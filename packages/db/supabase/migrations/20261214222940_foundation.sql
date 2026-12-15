-- Fase 0 — Foundation: tenants, members, platform admins, audit log, outbox, job failures.
-- Every table has RLS enabled with no default access (CLAUDE.md §6.2).
-- Privileges are explicit: Supabase grants everything on new public tables by default,
-- so each table revokes all and grants back only what its policies need.

-- ---------------------------------------------------------------------------
-- Private schema for helpers used by policies (not exposed by the Data API).
-- ---------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.member_role as enum ('owner');
create type public.business_status as enum ('active', 'suspended');
create type public.audit_actor_kind as enum ('owner', 'platform_admin');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.businesses (
  id uuid primary key,
  name text not null check (char_length(name) between 2 and 80),
  default_locale text not null default 'es' check (default_locale in ('es', 'en')),
  status public.business_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.business_members (
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null default 'owner',
  created_at timestamptz not null default now(),
  primary key (business_id, user_id)
);
create index business_members_user_id_idx on public.business_members (user_id);
-- A user owns at most one business (self-service sign-up). Also resolves sign-up races.
create unique index business_members_one_owned_business_idx
  on public.business_members (user_id) where role = 'owner';

create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Append-only. actor_user_id has no foreign key on purpose: the trail must survive
-- the deletion of the user that produced it.
create table public.audit_log (
  id bigint generated always as identity primary key,
  business_id uuid references public.businesses (id) on delete restrict,
  actor_user_id uuid not null,
  actor_kind public.audit_actor_kind not null,
  action text not null check (char_length(action) between 1 and 100),
  entity text not null check (char_length(entity) between 1 and 100),
  entity_id text,
  before jsonb,
  after jsonb,
  ip inet,
  user_agent text check (char_length(user_agent) <= 512),
  created_at timestamptz not null default now(),
  check (actor_kind = 'platform_admin' or business_id is not null)
);
create index audit_log_business_id_created_at_idx on public.audit_log (business_id, created_at desc);

create table public.outbox_events (
  id uuid primary key,
  business_id uuid not null references public.businesses (id) on delete cascade,
  type text not null check (char_length(type) between 1 and 100),
  payload jsonb not null,
  occurred_at timestamptz not null,
  processed_at timestamptz,
  attempts integer not null default 0 check (attempts >= 0),
  last_error text
);
create index outbox_events_business_id_idx on public.outbox_events (business_id);
create index outbox_events_pending_idx on public.outbox_events (occurred_at) where processed_at is null;

create table public.job_failures (
  id bigint generated always as identity primary key,
  business_id uuid references public.businesses (id) on delete set null,
  job text not null,
  payload jsonb,
  error text not null,
  attempts integer not null check (attempts >= 0),
  failed_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index job_failures_business_id_idx on public.job_failures (business_id);
create index job_failures_unresolved_idx on public.job_failures (failed_at desc) where resolved_at is null;

-- ---------------------------------------------------------------------------
-- Policy helpers (security definer: they read membership tables without
-- recursing into those tables' own policies).
-- ---------------------------------------------------------------------------
create function private.is_member(target_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.business_members m
    where m.business_id = target_business_id
      and m.user_id = (select auth.uid())
  );
$$;

-- Superadmin access requires MFA (aal2) on top of the platform_admins row (CLAUDE.md §6.3).
create function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.jwt() ->> 'aal') = 'aal2'
    and exists (
      select 1 from public.platform_admins a where a.user_id = (select auth.uid())
    );
$$;

revoke all on function private.is_member(uuid) from public, anon;
revoke all on function private.is_platform_admin() from public, anon;
grant execute on function private.is_member(uuid) to authenticated;
grant execute on function private.is_platform_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger businesses_touch_updated_at
  before update on public.businesses
  for each row execute function private.touch_updated_at();

-- audit_log is append-only for every role, service_role and table owner included.
create function private.reject_audit_log_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_log is append-only' using errcode = 'insufficient_privilege';
end;
$$;

create trigger audit_log_no_update_or_delete
  before update or delete on public.audit_log
  for each row execute function private.reject_audit_log_change();

create trigger audit_log_no_truncate
  before truncate on public.audit_log
  for each statement execute function private.reject_audit_log_change();

-- ---------------------------------------------------------------------------
-- Privileges and RLS
-- ---------------------------------------------------------------------------
revoke all on public.businesses, public.business_members, public.platform_admins,
  public.audit_log, public.outbox_events, public.job_failures
  from anon, authenticated;

alter table public.businesses enable row level security;
alter table public.business_members enable row level security;
alter table public.platform_admins enable row level security;
alter table public.audit_log enable row level security;
alter table public.outbox_events enable row level security;
alter table public.job_failures enable row level security;

-- businesses: members read and edit their own business. Status changes are superadmin-only (Fase 6).
grant select on public.businesses to authenticated;
grant update (name, default_locale) on public.businesses to authenticated;

create policy businesses_select on public.businesses
  for select to authenticated
  using ((select private.is_member(id)) or (select private.is_platform_admin()));

create policy businesses_update on public.businesses
  for update to authenticated
  using ((select private.is_member(id)))
  with check ((select private.is_member(id)));

-- business_members: a member sees the memberships of their business.
grant select on public.business_members to authenticated;

create policy business_members_select on public.business_members
  for select to authenticated
  using ((select private.is_member(business_id)) or (select private.is_platform_admin()));

-- platform_admins: a user can only see whether they are a superadmin.
grant select on public.platform_admins to authenticated;

create policy platform_admins_select_self on public.platform_admins
  for select to authenticated
  using (user_id = (select auth.uid()));

-- audit_log: read your business trail; write entries only as yourself. No update/delete grants.
grant select, insert on public.audit_log to authenticated;
revoke update, delete, truncate on public.audit_log from service_role;

create policy audit_log_select on public.audit_log
  for select to authenticated
  using ((select private.is_member(business_id)) or (select private.is_platform_admin()));

create policy audit_log_insert on public.audit_log
  for insert to authenticated
  with check (
    actor_user_id = (select auth.uid())
    and (
      (actor_kind = 'owner' and (select private.is_member(business_id)))
      or (actor_kind = 'platform_admin' and (select private.is_platform_admin()))
    )
  );

-- outbox_events: written in the same transaction as the change; processed by service_role jobs.
grant insert on public.outbox_events to authenticated;

create policy outbox_events_insert on public.outbox_events
  for insert to authenticated
  with check ((select private.is_member(business_id)));

-- job_failures: visible to the superadmin only; written by background jobs (service_role).
grant select on public.job_failures to authenticated;

create policy job_failures_select on public.job_failures
  for select to authenticated
  using ((select private.is_platform_admin()));

-- ---------------------------------------------------------------------------
-- Self-service sign-up (FASES.md, Fase 0): business + owner + outbox + audit, atomically.
-- Runs as definer because a user cannot read a business before being its member.
-- ---------------------------------------------------------------------------
create function public.register_business(
  p_business_id uuid,
  p_name text,
  p_default_locale text,
  p_event_id uuid,
  p_event_payload jsonb,
  p_occurred_at timestamptz,
  p_ip inet,
  p_user_agent text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception 'not authenticated' using errcode = 'insufficient_privilege';
  end if;

  if not exists (
    select 1 from auth.users u where u.id = v_user_id and u.email_confirmed_at is not null
  ) then
    raise exception 'email not verified' using errcode = 'FL001';
  end if;

  insert into public.businesses (id, name, default_locale, created_at, updated_at)
  values (p_business_id, p_name, p_default_locale, p_occurred_at, p_occurred_at);

  -- unique_violation (23505) here means the user already owns a business.
  insert into public.business_members (business_id, user_id, role, created_at)
  values (p_business_id, v_user_id, 'owner', p_occurred_at);

  insert into public.outbox_events (id, business_id, type, payload, occurred_at)
  values (p_event_id, p_business_id, 'BusinessRegistered', p_event_payload, p_occurred_at);

  insert into public.audit_log (
    business_id, actor_user_id, actor_kind, action, entity, entity_id, before, after, ip, user_agent, created_at
  )
  values (
    p_business_id, v_user_id, 'owner', 'business.register', 'business', p_business_id::text, null,
    jsonb_build_object('name', p_name, 'default_locale', p_default_locale),
    p_ip, left(p_user_agent, 512), p_occurred_at
  );
end;
$$;

revoke all on function public.register_business(uuid, text, text, uuid, jsonb, timestamptz, inet, text)
  from public, anon;
grant execute on function public.register_business(uuid, text, text, uuid, jsonb, timestamptz, inet, text)
  to authenticated;

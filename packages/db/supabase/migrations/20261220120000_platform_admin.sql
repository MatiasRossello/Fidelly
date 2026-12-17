-- Superadmin panel and business suspension (FASES.md, Fase 6; ADR 0012).
--
-- Reads that cross businesses go through security definer functions that check
-- private.is_platform_admin() (aal2 + platform_admins) and return counts, never customers'
-- personal data. Tenant tables keep their RLS policies untouched.

-- ---------------------------------------------------------------------------
-- Suspension: a suspended business cannot give stamps, redeem or send campaigns, whatever the
-- application does (defense in depth; the panel and the login also stop it).
-- ---------------------------------------------------------------------------
create function private.ensure_business_active()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.businesses b where b.id = new.business_id and b.status = 'suspended'
  ) then
    raise exception 'business suspended' using errcode = 'FL003';
  end if;
  return new;
end;
$$;
revoke all on function private.ensure_business_active() from public, anon, authenticated;

create trigger stamp_events_business_active
  before insert on public.stamp_events
  for each row execute function private.ensure_business_active();

create trigger redemptions_business_active
  before insert on public.redemptions
  for each row execute function private.ensure_business_active();

create trigger campaigns_business_active
  before insert on public.campaigns
  for each row execute function private.ensure_business_active();

create trigger birthday_benefits_redeem_business_active
  before update of redeemed_at on public.birthday_benefits
  for each row
  when (old.redeemed_at is null and new.redeemed_at is not null)
  execute function private.ensure_business_active();

-- The sign-up page of a suspended business shows a neutral message instead of a 404:
-- same data as before, plus `available`, and no program while suspended.
create or replace function public.signup_branch(p_join_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'available', bu.status = 'active',
    'business', jsonb_build_object(
      'id', bu.id, 'name', bu.name, 'logo_path', bu.logo_path,
      'brand_primary', bu.brand_primary, 'brand_secondary', bu.brand_secondary
    ),
    'branch', jsonb_build_object(
      'id', br.id, 'business_id', br.business_id, 'name', br.name, 'street', br.street,
      'street_number', br.street_number, 'city', br.city, 'province', br.province,
      'postal_code', br.postal_code, 'country', br.country
    ),
    'program', case when bu.status = 'active' then (
      select to_jsonb(p) from public.programs p
      where p.branch_id = br.id and p.status = 'active'
    ) end
  )
  from public.branches br
  join public.businesses bu on bu.id = br.business_id
  where br.join_code = p_join_code
    and br.deleted_at is null;
$$;

-- ---------------------------------------------------------------------------
-- Superadmin functions. Each one checks the caller first; nobody else may run them.
-- ---------------------------------------------------------------------------
create function private.require_platform_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'platform admin only' using errcode = '42501';
  end if;
end;
$$;
revoke all on function private.require_platform_admin() from public, anon;
grant execute on function private.require_platform_admin() to authenticated;

-- Platform-wide counts (no personal data).
create function public.admin_platform_metrics()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_platform_admin();
  return jsonb_build_object(
    'businesses_active', (select count(*) from public.businesses where status = 'active'),
    'businesses_suspended', (select count(*) from public.businesses where status = 'suspended'),
    'branches', (select count(*) from public.branches where deleted_at is null),
    'cards_apple', (
      select count(*) from public.cards where platform = 'apple' and status <> 'voided'
    ),
    'cards_google', (
      select count(*) from public.cards where platform = 'google' and status <> 'voided'
    ),
    'stamps_30d', (
      select count(*) from public.stamp_events
      where kind = 'scan' and created_at >= now() - interval '30 days'
    ),
    'redemptions_30d', (
      select count(*) from public.redemptions r
      join public.stamp_events e on e.id = r.stamp_event_id
      where e.created_at >= now() - interval '30 days'
    ),
    'open_failures', (select count(*) from public.job_failures where resolved_at is null)
  );
end;
$$;

-- Businesses with their counts, newest first, filtered by name and status.
create function public.admin_businesses(
  p_search text,
  p_status public.business_status,
  p_limit integer,
  p_offset integer
)
returns table (
  id uuid,
  name text,
  category text,
  status public.business_status,
  created_at timestamptz,
  branches bigint,
  cards bigint,
  total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_platform_admin();
  return query
    select b.id, b.name, b.category::text, b.status, b.created_at,
      (select count(*) from public.branches br
        where br.business_id = b.id and br.deleted_at is null),
      (select count(*) from public.cards c
        where c.business_id = b.id and c.status <> 'voided'),
      count(*) over ()
    from public.businesses b
    where (p_search is null or b.name ilike '%' || p_search || '%')
      and (p_status is null or b.status = p_status)
    order by b.created_at desc
    limit least(greatest(p_limit, 1), 100)
    offset greatest(p_offset, 0);
end;
$$;

-- One business and its branches (address and counts; no customers).
create function public.admin_business(p_business_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_platform_admin();
  return (
    select jsonb_build_object(
      'id', b.id, 'name', b.name, 'category', b.category, 'status', b.status,
      'created_at', b.created_at, 'default_locale', b.default_locale,
      'branches', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', br.id, 'name', br.name, 'city', br.city, 'province', br.province,
          'created_at', br.created_at,
          'has_active_program', exists (
            select 1 from public.programs p where p.branch_id = br.id and p.status = 'active'
          ),
          'cards', (select count(*) from public.cards c
            where c.branch_id = br.id and c.status <> 'voided')
        ) order by br.created_at)
        from public.branches br
        where br.business_id = b.id and br.deleted_at is null
      ), '[]'::jsonb)
    )
    from public.businesses b
    where b.id = p_business_id
  );
end;
$$;

-- Suspend or reactivate. Returns the previous status, null when the business does not exist.
create function public.admin_set_business_status(
  p_business_id uuid,
  p_status public.business_status
)
returns public.business_status
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_previous public.business_status;
begin
  perform private.require_platform_admin();
  select status into v_previous from public.businesses where id = p_business_id for update;
  if v_previous is not null and v_previous <> p_status then
    update public.businesses set status = p_status, updated_at = now() where id = p_business_id;
  end if;
  return v_previous;
end;
$$;

-- Marks a failure as resolved and returns what is needed to enqueue it again.
-- Null when it does not exist or was already resolved.
create function public.admin_resolve_job_failure(p_failure_id bigint)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_failure jsonb;
begin
  perform private.require_platform_admin();
  update public.job_failures
  set resolved_at = now()
  where id = p_failure_id and resolved_at is null
  returning jsonb_build_object('business_id', business_id, 'job', job, 'payload', payload)
  into v_failure;
  return v_failure;
end;
$$;

revoke all on function public.admin_platform_metrics() from public, anon;
revoke all on function public.admin_businesses(text, public.business_status, integer, integer)
  from public, anon;
revoke all on function public.admin_business(uuid) from public, anon;
revoke all on function public.admin_set_business_status(uuid, public.business_status)
  from public, anon;
revoke all on function public.admin_resolve_job_failure(bigint) from public, anon;
grant execute on function public.admin_platform_metrics() to authenticated;
grant execute on function public.admin_businesses(text, public.business_status, integer, integer)
  to authenticated;
grant execute on function public.admin_business(uuid) to authenticated;
grant execute on function public.admin_set_business_status(uuid, public.business_status)
  to authenticated;
grant execute on function public.admin_resolve_job_failure(bigint) to authenticated;

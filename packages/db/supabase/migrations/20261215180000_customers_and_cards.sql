-- Fase 2 — Customers, cards and wallet passes; anonymous sign-up through the branch's link.
-- Same rules as before: RLS on every table, explicit grants, tenant id on every row.

-- ---------------------------------------------------------------------------
-- Branch sign-up link (CLAUDE.md §2.7): /unirse/{join_code}
-- ---------------------------------------------------------------------------
-- 10 characters of base32 (50 random bits). 256 is a multiple of 32, so every letter is
-- equally likely.
create function private.new_join_code()
returns text
language sql
volatile
set search_path = ''
as $$
  select string_agg(
    substr('abcdefghijklmnopqrstuvwxyz234567', (get_byte(bytes, i) % 32) + 1, 1), '' order by i
  )
  from (select extensions.gen_random_bytes(10) as bytes) as random, generate_series(0, 9) as i;
$$;
revoke all on function private.new_join_code() from public, anon;
grant execute on function private.new_join_code() to authenticated, service_role;

-- Volatile default: existing branches each get their own code.
alter table public.branches
  add column join_code text not null default private.new_join_code()
    check (join_code ~ '^[a-z2-7]{10}$');
alter table public.branches add constraint branches_join_code_key unique (join_code);

-- Cards point at (program, branch, business) at once, so a card can never mix branches.
alter table public.programs
  add constraint programs_id_branch_business_key unique (id, branch_id, business_id),
  add constraint programs_id_business_key unique (id, business_id);

-- ---------------------------------------------------------------------------
-- Customers (CLAUDE.md §2.7, §6.9). Personal fields become null when the customer asks
-- to be erased (erased_at set); events stay, anonymized.
-- ---------------------------------------------------------------------------
create table public.customers (
  id uuid primary key,
  business_id uuid not null,
  branch_id uuid not null,
  first_name text check (char_length(first_name) between 1 and 60),
  last_name text check (char_length(last_name) between 1 and 60),
  email text check (char_length(email) <= 254 and email = lower(email)),
  birth_date date,
  privacy_accepted_at timestamptz not null,
  privacy_text_version text not null check (char_length(privacy_text_version) between 1 and 20),
  marketing_consent_at timestamptz,
  marketing_text_version text check (char_length(marketing_text_version) between 1 and 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  erased_at timestamptz,
  foreign key (branch_id, business_id) references public.branches (id, business_id) on delete cascade,
  unique (id, branch_id, business_id),
  check (
    (erased_at is null and first_name is not null and last_name is not null
      and email is not null and birth_date is not null)
    or (erased_at is not null and first_name is null and last_name is null
      and email is null and birth_date is null)
  ),
  check ((marketing_consent_at is null) = (marketing_text_version is null))
);
-- The email is unique per branch (CLAUDE.md §2.7).
create unique index customers_branch_email_key on public.customers (branch_id, email)
  where email is not null;
create index customers_business_id_idx on public.customers (business_id);

create trigger customers_touch_updated_at
  before update on public.customers
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Cards (CLAUDE.md §2.3, §5.2). The pass QR carries public_token, never the id.
-- ---------------------------------------------------------------------------
create type public.card_status as enum ('in_progress', 'reward_available', 'voided');
create type public.wallet_platform as enum ('apple', 'google');

create table public.cards (
  id uuid primary key,
  business_id uuid not null,
  branch_id uuid not null,
  program_id uuid not null,
  customer_id uuid not null,
  public_token text not null unique check (public_token ~ '^[A-Za-z0-9_-]{43}$'),
  stamps smallint not null default 0 check (stamps between 0 and 30),
  cycle integer not null default 1 check (cycle >= 1),
  status public.card_status not null default 'in_progress',
  platform public.wallet_platform,
  wallet_removed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (program_id, branch_id, business_id)
    references public.programs (id, branch_id, business_id) on delete cascade,
  foreign key (customer_id, branch_id, business_id)
    references public.customers (id, branch_id, business_id) on delete cascade,
  unique (id, business_id)
);
-- One card in progress per customer and branch (CLAUDE.md §2.3).
create unique index cards_one_open_per_customer on public.cards (customer_id, branch_id)
  where status <> 'voided';
create index cards_business_id_idx on public.cards (business_id);
create index cards_program_id_idx on public.cards (program_id);

create trigger cards_touch_updated_at
  before update on public.cards
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Wallet passes (CLAUDE.md §4.4, §4.5). Written by background jobs and the Apple web
-- service (service_role); owners may read them.
-- ---------------------------------------------------------------------------
create table public.google_classes (
  program_id uuid primary key,
  business_id uuid not null,
  class_id text not null unique check (char_length(class_id) <= 200),
  -- Hash of what was last sent, so an unchanged design is not sent again.
  content_hash text not null check (char_length(content_hash) = 64),
  synced_at timestamptz not null,
  foreign key (program_id, business_id) references public.programs (id, business_id) on delete cascade
);
create index google_classes_business_id_idx on public.google_classes (business_id);

create table public.google_objects (
  card_id uuid primary key,
  business_id uuid not null,
  object_id text not null unique check (char_length(object_id) <= 200),
  state text not null check (state in ('ACTIVE', 'INACTIVE', 'COMPLETED', 'EXPIRED')),
  content_hash text not null check (char_length(content_hash) = 64),
  synced_at timestamptz not null,
  foreign key (card_id, business_id) references public.cards (id, business_id) on delete cascade
);
create index google_objects_business_id_idx on public.google_objects (business_id);

create table public.apple_passes (
  card_id uuid primary key,
  business_id uuid not null,
  serial_number text not null unique check (char_length(serial_number) between 16 and 64),
  -- SHA-256 of the pass's authenticationToken; compared in constant time (CLAUDE.md §4.4).
  auth_token_hash bytea not null check (octet_length(auth_token_hash) = 32),
  -- Last change of the pass content (If-Modified-Since, passesUpdatedSince).
  updated_at timestamptz not null default now(),
  voided boolean not null default false,
  foreign key (card_id, business_id) references public.cards (id, business_id) on delete cascade
);
create index apple_passes_business_id_idx on public.apple_passes (business_id);

create table public.apple_registrations (
  device_library_id text not null check (char_length(device_library_id) between 1 and 128),
  serial_number text not null references public.apple_passes (serial_number) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  push_token text not null check (char_length(push_token) between 1 and 200),
  created_at timestamptz not null default now(),
  primary key (device_library_id, serial_number)
);
create index apple_registrations_serial_idx on public.apple_registrations (serial_number);
create index apple_registrations_business_id_idx on public.apple_registrations (business_id);

-- ---------------------------------------------------------------------------
-- Privileges and RLS. Owners read their own customers and cards (the panel lists them in
-- Fase 3); nobody writes from the panel yet. Push tokens stay with service_role.
-- ---------------------------------------------------------------------------
revoke all on public.customers, public.cards, public.google_classes, public.google_objects,
  public.apple_passes, public.apple_registrations
  from anon, authenticated;

alter table public.customers enable row level security;
alter table public.cards enable row level security;
alter table public.google_classes enable row level security;
alter table public.google_objects enable row level security;
alter table public.apple_passes enable row level security;
alter table public.apple_registrations enable row level security;

grant select on public.customers, public.cards, public.google_objects to authenticated;
-- Column grant: the auth token hash is the web service's business only.
grant select (card_id, business_id, serial_number, updated_at, voided) on public.apple_passes
  to authenticated;

create policy customers_select on public.customers
  for select to authenticated
  using ((select private.is_member(business_id)));
create policy cards_select on public.cards
  for select to authenticated
  using ((select private.is_member(business_id)));
create policy google_objects_select on public.google_objects
  for select to authenticated
  using ((select private.is_member(business_id)));
create policy apple_passes_select on public.apple_passes
  for select to authenticated
  using ((select private.is_member(business_id)));

-- ---------------------------------------------------------------------------
-- Anonymous sign-up. The page and the form run as `anon` and can only call these two
-- functions: they never read a table (ADR 0007). The rules live in the domain; these
-- functions make the write atomic and answer only what the page may know.
-- ---------------------------------------------------------------------------

-- Public data of a branch's sign-up page: brand, branch name and address, active program.
create function public.signup_branch(p_join_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'business', jsonb_build_object(
      'id', bu.id, 'name', bu.name, 'logo_path', bu.logo_path,
      'brand_primary', bu.brand_primary, 'brand_secondary', bu.brand_secondary
    ),
    'branch', jsonb_build_object(
      'id', br.id, 'business_id', br.business_id, 'name', br.name, 'street', br.street,
      'street_number', br.street_number, 'city', br.city, 'province', br.province,
      'postal_code', br.postal_code, 'country', br.country
    ),
    'program', (
      select to_jsonb(p) from public.programs p
      where p.branch_id = br.id and p.status = 'active'
    )
  )
  from public.branches br
  join public.businesses bu on bu.id = br.business_id
  where br.join_code = p_join_code
    and br.deleted_at is null
    and bu.status = 'active';
$$;

-- Customer + card + CardIssued in one transaction. 'existing' when the email is already a
-- customer of the branch: nothing is written and no pass is issued (CLAUDE.md §2.7).
create function public.enroll_customer(
  p_branch_id uuid,
  p_program_id uuid,
  p_customer_id uuid,
  p_first_name text,
  p_last_name text,
  p_email text,
  p_birth_date date,
  p_privacy_text_version text,
  p_marketing_text_version text,
  p_card_id uuid,
  p_public_token text,
  p_platform public.wallet_platform,
  p_event_id uuid,
  p_event_payload jsonb,
  p_occurred_at timestamptz
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_branch_id uuid;
  v_business_id uuid;
  v_inserted uuid;
begin
  select br.id, br.business_id into v_branch_id, v_business_id
  from public.branches br
  join public.businesses bu on bu.id = br.business_id
  join public.programs p on p.branch_id = br.id and p.status = 'active'
  where br.id = p_branch_id
    and br.deleted_at is null
    and bu.status = 'active'
    and p.id = p_program_id;
  if v_branch_id is null then
    -- The program stopped being active (or the branch went away) since the page loaded.
    raise exception 'no active program' using errcode = 'FL002';
  end if;

  insert into public.customers (
    id, business_id, branch_id, first_name, last_name, email, birth_date,
    privacy_accepted_at, privacy_text_version, marketing_consent_at, marketing_text_version,
    created_at, updated_at
  )
  values (
    p_customer_id, v_business_id, v_branch_id, p_first_name, p_last_name, p_email, p_birth_date,
    p_occurred_at, p_privacy_text_version,
    case when p_marketing_text_version is not null then p_occurred_at end,
    p_marketing_text_version, p_occurred_at, p_occurred_at
  )
  on conflict (branch_id, email) where email is not null do nothing
  returning id into v_inserted;
  if v_inserted is null then
    return 'existing';
  end if;

  insert into public.cards (
    id, business_id, branch_id, program_id, customer_id, public_token, platform,
    created_at, updated_at
  )
  values (
    p_card_id, v_business_id, v_branch_id, p_program_id, p_customer_id, p_public_token,
    p_platform, p_occurred_at, p_occurred_at
  );

  insert into public.outbox_events (id, business_id, type, payload, occurred_at)
  values (p_event_id, v_business_id, 'CardIssued', p_event_payload, p_occurred_at);

  return 'issued';
end;
$$;

revoke all on function public.signup_branch(text) from public;
revoke all on function public.enroll_customer(
  uuid, uuid, uuid, text, text, text, date, text, text, uuid, text, public.wallet_platform, uuid,
  jsonb, timestamptz
) from public;
grant execute on function public.signup_branch(text) to anon, authenticated;
grant execute on function public.enroll_customer(
  uuid, uuid, uuid, text, text, text, date, text, text, uuid, text, public.wallet_platform, uuid,
  jsonb, timestamptz
) to anon;

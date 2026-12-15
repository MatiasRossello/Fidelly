-- Fase 1 — Business settings, branches with opening hours, stamp programs and brand assets.
-- Same rules as the foundation: RLS on every table, explicit grants, tenant id on every row.

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------------------
-- Business settings (CLAUDE.md §2.1)
-- ---------------------------------------------------------------------------
alter table public.businesses
  add column logo_path text check (char_length(logo_path) <= 300),
  add column brand_primary text not null default '#603BC2' check (brand_primary ~ '^#[0-9A-F]{6}$'),
  add column brand_secondary text not null default '#FFE08A' check (brand_secondary ~ '^#[0-9A-F]{6}$'),
  add column contact_email text check (char_length(contact_email) <= 254),
  add column contact_phone text check (char_length(contact_phone) <= 30),
  add column website_url text check (website_url ~ '^https://' and char_length(website_url) <= 200),
  add column instagram text check (char_length(instagram) <= 31);

-- Logos live under the business's own folder in brand-assets.
alter table public.businesses
  add constraint businesses_logo_path_own_folder
  check (logo_path is null or logo_path like id::text || '/%');

grant update (logo_path, brand_primary, brand_secondary, contact_email, contact_phone, website_url, instagram)
  on public.businesses to authenticated;

-- ---------------------------------------------------------------------------
-- Branches (CLAUDE.md §2.1, §2.6)
-- ---------------------------------------------------------------------------
create table public.branches (
  id uuid primary key,
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  street text not null check (char_length(street) between 1 and 120),
  street_number text not null check (char_length(street_number) between 1 and 10),
  city text not null check (char_length(city) between 1 and 80),
  province text not null check (province in (
    'buenos_aires', 'caba', 'catamarca', 'chaco', 'chubut', 'cordoba', 'corrientes', 'entre_rios',
    'formosa', 'jujuy', 'la_pampa', 'la_rioja', 'mendoza', 'misiones', 'neuquen', 'rio_negro',
    'salta', 'san_juan', 'san_luis', 'santa_cruz', 'santa_fe', 'santiago_del_estero',
    'tierra_del_fuego', 'tucuman'
  )),
  postal_code text not null check (postal_code ~ '^(\d{4}|[A-Z]\d{4}[A-Z]{3})$'),
  country text not null default 'AR' check (country = 'AR'),
  -- Only pins confirmed by the owner are stored: all three are set together or all null.
  latitude double precision check (latitude between -56 and -21),
  longitude double precision check (longitude between -74 and -53),
  location_confirmed_at timestamptz,
  timezone text not null default 'America/Argentina/Buenos_Aires'
    check (timezone like 'America/Argentina/%'),
  phone text check (char_length(phone) <= 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- Lets child tables reference (id, business_id) so a row can never mix two tenants.
  unique (id, business_id),
  check (
    (latitude is null and longitude is null and location_confirmed_at is null)
    or (latitude is not null and longitude is not null and location_confirmed_at is not null)
  )
);
create index branches_business_id_idx on public.branches (business_id) where deleted_at is null;

create trigger branches_touch_updated_at
  before update on public.branches
  for each row execute function private.touch_updated_at();

-- Opening hours: minutes since midnight, ISO weekday (1 = Monday). Several ranges per day
-- (split schedules); a day without rows is closed. Overlaps are impossible by construction.
create table public.branch_hours (
  branch_id uuid not null,
  business_id uuid not null,
  weekday smallint not null check (weekday between 1 and 7),
  opens_minute smallint not null check (opens_minute between 0 and 1439),
  closes_minute smallint not null check (closes_minute between 1 and 1440),
  check (opens_minute < closes_minute),
  foreign key (branch_id, business_id) references public.branches (id, business_id) on delete cascade,
  constraint branch_hours_no_overlap exclude using gist (
    branch_id with =,
    weekday with =,
    int4range(opens_minute, closes_minute) with &&
  )
);
create index branch_hours_business_id_idx on public.branch_hours (business_id);

-- ---------------------------------------------------------------------------
-- Stamp programs (CLAUDE.md §2.2)
-- ---------------------------------------------------------------------------
create type public.program_status as enum ('draft', 'active', 'archived');

create table public.programs (
  id uuid primary key,
  business_id uuid not null,
  branch_id uuid not null,
  status public.program_status not null default 'draft',
  name text not null check (char_length(name) between 2 and 60),
  stamps_required smallint not null check (stamps_required between 2 and 30),
  reward_description text not null check (char_length(reward_description) between 2 and 120),
  background_color text not null check (background_color ~ '^#[0-9A-F]{6}$'),
  foreground_color text not null check (foreground_color ~ '^#[0-9A-F]{6}$'),
  label_color text not null check (label_color ~ '^#[0-9A-F]{6}$'),
  stamp_icon text not null check (stamp_icon in (
    'stamp', 'coffee', 'star', 'heart', 'scissors', 'pizza', 'ice_cream', 'paw', 'gift', 'sparkles'
  )),
  logo_path text check (logo_path like business_id::text || '/%'),
  cover_path text check (cover_path like business_id::text || '/%'),
  proximity_enabled boolean not null default false,
  proximity_text text not null default '' check (char_length(proximity_text) <= 60),
  birthday_enabled boolean not null default false,
  birthday_text text not null default '' check (char_length(birthday_text) <= 120),
  birthday_valid_days smallint not null default 7 check (birthday_valid_days between 1 and 60),
  min_minutes_between_stamps smallint not null default 10
    check (min_minutes_between_stamps between 0 and 1440),
  terms text not null default '' check (char_length(terms) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  activated_at timestamptz,
  archived_at timestamptz,
  foreign key (branch_id, business_id) references public.branches (id, business_id) on delete cascade,
  check (status <> 'active' or activated_at is not null),
  check (status <> 'archived' or archived_at is not null)
);
create index programs_business_id_idx on public.programs (business_id);
create index programs_branch_id_idx on public.programs (branch_id);
-- At most one active program per branch, also under concurrent requests.
create unique index programs_one_active_per_branch on public.programs (branch_id)
  where status = 'active';

create trigger programs_touch_updated_at
  before update on public.programs
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Privileges and RLS: members of the business only. No DELETE on branches or programs
-- (soft delete / archive); hours are replaced as a whole, so they can be deleted.
-- ---------------------------------------------------------------------------
revoke all on public.branches, public.branch_hours, public.programs from anon, authenticated;

alter table public.branches enable row level security;
alter table public.branch_hours enable row level security;
alter table public.programs enable row level security;

grant select, insert, update on public.branches to authenticated;
grant select, insert, delete on public.branch_hours to authenticated;
grant select, insert, update on public.programs to authenticated;

create policy branches_select on public.branches
  for select to authenticated
  using ((select private.is_member(business_id)) or (select private.is_platform_admin()));
create policy branches_insert on public.branches
  for insert to authenticated
  with check ((select private.is_member(business_id)));
create policy branches_update on public.branches
  for update to authenticated
  using ((select private.is_member(business_id)))
  with check ((select private.is_member(business_id)));

create policy branch_hours_select on public.branch_hours
  for select to authenticated
  using ((select private.is_member(business_id)) or (select private.is_platform_admin()));
create policy branch_hours_insert on public.branch_hours
  for insert to authenticated
  with check ((select private.is_member(business_id)));
create policy branch_hours_delete on public.branch_hours
  for delete to authenticated
  using ((select private.is_member(business_id)));

create policy programs_select on public.programs
  for select to authenticated
  using ((select private.is_member(business_id)) or (select private.is_platform_admin()));
create policy programs_insert on public.programs
  for insert to authenticated
  with check ((select private.is_member(business_id)));
create policy programs_update on public.programs
  for update to authenticated
  using ((select private.is_member(business_id)))
  with check ((select private.is_member(business_id)));

-- ---------------------------------------------------------------------------
-- Brand assets (logos, card covers): public read, because Google Wallet fetches images by
-- URL. Writes only inside the folder named after a business the user belongs to.
-- PNG only and 1 MB at most, also enforced by the bucket.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('brand-assets', 'brand-assets', true, 1048576, array['image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Folder name as a uuid, or null when it is not one (never an error inside a policy).
create function private.business_folder(object_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(object_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(object_name, '/', 1)::uuid
  end;
$$;
revoke all on function private.business_folder(text) from public, anon;
grant execute on function private.business_folder(text) to authenticated;

create policy brand_assets_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'brand-assets'
    and (select private.is_member(private.business_folder(name)))
  );
create policy brand_assets_update on storage.objects
  for update to authenticated
  using (bucket_id = 'brand-assets' and (select private.is_member(private.business_folder(name))))
  with check (bucket_id = 'brand-assets' and (select private.is_member(private.business_folder(name))));
create policy brand_assets_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'brand-assets' and (select private.is_member(private.business_folder(name))));

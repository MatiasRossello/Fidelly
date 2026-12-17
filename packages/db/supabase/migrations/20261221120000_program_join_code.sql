-- The sign-up link and its QR belong to the program, not to the branch (ADR 0013).
-- Each program has its own `join_code`; /unirse/{join_code} signs customers up to that program.

alter table public.programs
  add column join_code text not null default private.new_join_code()
    check (join_code ~ '^[a-z2-7]{10}$');

-- QR codes already printed keep working: the active program of each branch takes over the
-- branch's code. Every other program keeps the fresh code the default gave it.
update public.programs p
set join_code = b.join_code
from public.branches b
where b.id = p.branch_id
  and p.status = 'active';

alter table public.programs add constraint programs_join_code_key unique (join_code);
alter table public.branches drop column join_code;

-- Public data of a program's sign-up page: brand, branch name and address, and the program
-- when it is active. A draft or archived program shows none (the page says it is not
-- available yet), and so does a suspended business.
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
    'program', case when bu.status = 'active' and p.status = 'active' then to_jsonb(p) end
  )
  from public.programs p
  join public.branches br on br.id = p.branch_id
  join public.businesses bu on bu.id = br.business_id
  where p.join_code = p_join_code
    and br.deleted_at is null;
$$;

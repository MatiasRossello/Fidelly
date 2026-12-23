-- Businesses that already exist keep their status. From now on, a sign-up starts as 'pending'
-- until a superadmin activates it (ADR 0015).
alter table public.businesses alter column status set default 'pending';

-- Only an active business gives stamps, redeems or sends campaigns: pending ones are blocked
-- like suspended ones.
create or replace function private.ensure_business_active()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.businesses b where b.id = new.business_id and b.status <> 'active'
  ) then
    raise exception 'business suspended' using errcode = 'FL003';
  end if;
  return new;
end;
$$;

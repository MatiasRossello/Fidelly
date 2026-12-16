-- Business category ("rubro"), chosen at sign-up. Null for businesses created before it existed.
-- The list mirrors businessCategories in packages/domain (business/business.ts).

alter table public.businesses
  add column category text
    check (category in (
      'cafe', 'restaurant', 'bakery', 'ice_cream', 'hair_barber', 'beauty', 'clothing',
      'grocery', 'other'
    ));

-- register_business gains the category: same checks and writes as before (foundation migration).
drop function public.register_business(uuid, text, text, uuid, jsonb, timestamptz, inet, text);

create function public.register_business(
  p_business_id uuid,
  p_name text,
  p_default_locale text,
  p_category text,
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

  insert into public.businesses (id, name, default_locale, category, created_at, updated_at)
  values (p_business_id, p_name, p_default_locale, p_category, p_occurred_at, p_occurred_at);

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
    jsonb_build_object('name', p_name, 'default_locale', p_default_locale, 'category', p_category),
    p_ip, left(p_user_agent, 512), p_occurred_at
  );
end;
$$;

revoke all on function public.register_business(uuid, text, text, text, uuid, jsonb, timestamptz, inet, text)
  from public, anon;
grant execute on function public.register_business(uuid, text, text, text, uuid, jsonb, timestamptz, inet, text)
  to authenticated;

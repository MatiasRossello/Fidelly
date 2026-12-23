-- Test helpers shared by every pgTAP file. Committed (no rollback) so later files can use
-- them; they live in the `tests` schema, which only exists in local/CI test databases.
create extension if not exists pgtap with schema extensions;

create schema if not exists tests;
grant usage on schema tests to anon, authenticated, service_role;

-- Creates a user in auth.users. Emails use the reserved .test TLD.
create or replace function tests.create_user(p_email text, p_confirmed boolean default true)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := gen_random_uuid();
begin
  insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, created_at, updated_at)
  values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', p_email,
    case when p_confirmed then now() end, now(), now()
  );
  return v_id;
end;
$$;

-- Acts as an authenticated user for the rest of the transaction, like a real session JWT.
create or replace function tests.authenticate_as(p_user_id uuid, p_aal text default 'aal1')
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', p_user_id, 'role', 'authenticated', 'aal', p_aal)::text,
    true
  );
  perform set_config('role', 'authenticated', true);
end;
$$;

create or replace function tests.as_anon()
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
end;
$$;

create or replace function tests.as_postgres()
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform set_config('request.jwt.claims', '', true);
  perform set_config('role', 'postgres', true);
end;
$$;

-- Registers a business for a user through the real sign-up function and activates it, as the
-- platform does (new businesses are pending, ADR 0015).
create or replace function tests.register_business_for(p_user_id uuid, p_name text)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_business_id uuid := gen_random_uuid();
begin
  perform tests.authenticate_as(p_user_id);
  perform public.register_business(
    v_business_id, p_name, 'es', 'cafe', gen_random_uuid(),
    jsonb_build_object('ownerId', p_user_id), now(), '127.0.0.1'::inet, 'pgtap'
  );
  perform tests.as_postgres();
  update public.businesses set status = 'active' where id = v_business_id;
  return v_business_id;
end;
$$;

grant execute on all functions in schema tests to anon, authenticated, service_role;

begin;
select plan(1);
select has_function('tests', 'authenticate_as', array['uuid', 'text'], 'test helpers are installed');
select * from finish();
rollback;

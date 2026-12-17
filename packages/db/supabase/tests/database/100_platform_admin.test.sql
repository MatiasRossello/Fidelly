-- Fase 6: the superadmin functions run only for a platform admin with MFA (aal2), and a
-- suspended business cannot stamp, redeem or send campaigns (FASES.md, Fase 6; ADR 0012).
begin;
select plan(23);

select tests.create_user('owner-a-f6@fidelly.test') as a \gset user_
select tests.create_user('owner-b-f6@fidelly.test') as b \gset user_
select tests.create_user('admin-f6@fidelly.test') as admin \gset user_
select tests.register_business_for(:'user_a', 'Comercio A') as a \gset business_
select tests.register_business_for(:'user_b', 'Comercio B') as b \gset business_

select gen_random_uuid() as a \gset branch_
select gen_random_uuid() as a \gset program_
select gen_random_uuid() as a \gset card_

select tests.authenticate_as(:'user_a');
insert into public.branches (id, business_id, name, street, street_number, city, province, postal_code)
values (:'branch_a', :'business_a', 'Centro', 'Corrientes', '1234', 'CABA', 'caba', 'C1043AAZ');
insert into public.programs (id, business_id, branch_id, name, stamps_required, reward_description,
  background_color, foreground_color, label_color, stamp_icon, status, activated_at)
values (:'program_a', :'business_a', :'branch_a', 'Café', 3, 'Un café', '#603BC2', '#FFFFFF',
  '#FFE08A', 'coffee', 'active', now());
select join_code as join from public.programs where id = :'program_a' \gset branch_

select tests.as_anon();
select public.enroll_customer(
  :'branch_a', :'program_a', gen_random_uuid(), 'Ana', 'Pérez', 'ana-f6@example.com', '1990-05-20',
  '2026-12-16', null, :'card_a', repeat('e', 43), 'google', gen_random_uuid());

select tests.as_postgres();
insert into public.platform_admins (user_id) values (:'user_admin');
insert into public.job_failures (business_id, job, payload, error, attempts)
values (:'business_a', 'wallet/sync-card', '{"cardId": "x"}', 'timeout', 5);
select id as failure from public.job_failures where business_id = :'business_a' \gset

-- An owner cannot run any superadmin function.
select tests.authenticate_as(:'user_a');
select throws_ok('select public.admin_platform_metrics()', '42501', null,
  'an owner cannot read the platform metrics');
select throws_ok('select * from public.admin_businesses(null, null, 50, 0)', '42501', null,
  'an owner cannot list the businesses');
select throws_ok(format('select public.admin_business(%L)', :'business_b'), '42501', null,
  'an owner cannot read another business through the superadmin functions');
select throws_ok(
  format($$select public.admin_set_business_status(%L, 'suspended')$$, :'business_b'),
  '42501', null, 'an owner cannot suspend a business');
select throws_ok(format('select public.admin_resolve_job_failure(%s)', :'failure'), '42501', null,
  'an owner cannot touch job failures');
select is_empty('select 1 from public.job_failures', 'an owner sees no job failures');

-- A platform admin without MFA cannot either.
select tests.authenticate_as(:'user_admin', 'aal1');
select throws_ok('select public.admin_platform_metrics()', '42501', null,
  'a superadmin without MFA cannot read the metrics');
select throws_ok(
  format($$select public.admin_set_business_status(%L, 'suspended')$$, :'business_a'),
  '42501', null, 'a superadmin without MFA cannot suspend');

-- With MFA: counts, listing, detail.
select tests.authenticate_as(:'user_admin', 'aal2');
select ok((public.admin_platform_metrics() ->> 'businesses_active')::int >= 2,
  'the superadmin reads the platform metrics');
select is(
  (select branches from public.admin_businesses('Comercio A', null, 50, 0)
    where id = :'business_a'), 1::bigint,
  'the listing counts the branches of each business');
select is(
  (select cards from public.admin_businesses('Comercio A', null, 50, 0)
    where id = :'business_a'), 1::bigint,
  'the listing counts the cards of each business');
select is(
  jsonb_array_length(public.admin_business(:'business_a') -> 'branches'), 1,
  'the detail lists the branches');
select ok(
  public.admin_business(:'business_a')::text not like '%ana-f6@example.com%',
  'the detail carries no customer data');

-- Suspension.
select is(
  public.admin_set_business_status(:'business_a', 'suspended')::text, 'active',
  'suspending returns the previous status');
select is(
  (select status::text from public.businesses where id = :'business_a'), 'suspended',
  'the business is suspended');

select tests.authenticate_as(:'user_a');
select throws_ok(
  format($$insert into public.stamp_events (id, business_id, card_id, cycle, delta, kind, idempotency_key)
    values (gen_random_uuid(), %L, %L, 1, 1, 'scan', gen_random_uuid())$$, :'business_a', :'card_a'),
  'FL003', null, 'a suspended business cannot give stamps');
select throws_ok(
  format($$insert into public.campaigns (id, business_id, branch_id, message, local_date, recipients)
    values (gen_random_uuid(), %L, %L, 'Hola', current_date, 1)$$, :'business_a', :'branch_a'),
  'FL003', null, 'a suspended business cannot send campaigns');

select tests.as_anon();
select is(public.signup_branch(:'branch_join') ->> 'available', 'false',
  'the sign-up page knows the business is not available');
select ok(public.signup_branch(:'branch_join') -> 'program' = 'null'::jsonb,
  'and gets no program to sign up to');

-- Reactivation brings everything back.
select tests.authenticate_as(:'user_admin', 'aal2');
select is(
  public.admin_set_business_status(:'business_a', 'active')::text, 'suspended',
  'reactivating returns the previous status');
select tests.authenticate_as(:'user_a');
select lives_ok(
  format($$insert into public.stamp_events (id, business_id, card_id, cycle, delta, kind, idempotency_key)
    values (gen_random_uuid(), %L, %L, 1, 1, 'scan', gen_random_uuid())$$, :'business_a', :'card_a'),
  'a reactivated business gives stamps again');

-- Retrying a failure resolves it once.
select tests.authenticate_as(:'user_admin', 'aal2');
select is(
  public.admin_resolve_job_failure(:'failure') ->> 'job', 'wallet/sync-card',
  'resolving a failure returns the job to enqueue again');
select is(public.admin_resolve_job_failure(:'failure'), null,
  'a resolved failure cannot be retried twice');

select * from finish();
rollback;

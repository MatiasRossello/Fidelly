-- A sign-up waits for the platform's approval (ADR 0015).
begin;
select plan(3);

select tests.create_user('waiting@fidelly.test') as owner \gset user_
select gen_random_uuid() as id \gset business_

select tests.authenticate_as(:'user_owner');
select public.register_business(
  :'business_id', 'En espera', 'es', null, gen_random_uuid(), '{}', now(), null, null
);
select throws_ok(
  format($$update public.businesses set status = 'active' where id = %L$$, :'business_id'),
  '42501',
  null,
  'the owner cannot activate their own business'
);
select tests.as_postgres();
select results_eq(
  format('select status::text from public.businesses where id = %L', :'business_id'),
  $$values ('pending')$$,
  'a new business is pending'
);
select throws_ok(
  format(
    $$insert into public.campaigns (business_id) values (%L)$$,
    :'business_id'
  ),
  'FL003',
  'business suspended',
  'a pending business cannot send campaigns'
);

select * from finish();
rollback;

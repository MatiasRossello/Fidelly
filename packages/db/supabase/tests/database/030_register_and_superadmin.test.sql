-- Self-service sign-up rules and the superadmin's MFA requirement.
begin;
select plan(12);

select tests.create_user('unverified@fidelly.test', false) as unverified \gset user_
select tests.create_user('owner@fidelly.test') as owner \gset user_
select tests.create_user('admin@fidelly.test') as admin \gset user_

-- Sign-up requires a verified email.
select tests.authenticate_as(:'user_unverified');
select throws_ok(
  $$select public.register_business(gen_random_uuid(), 'Sin verificar', 'es', null, gen_random_uuid(), '{}', now(), null, null)$$,
  'FL001',
  'email not verified',
  'register_business rejects an unverified email'
);
select tests.as_postgres();
select is_empty(
  format('select 1 from public.business_members where user_id = %L', :'user_unverified'),
  'no business was created for the unverified user'
);

-- A verified user registers once: business, owner membership, outbox event and audit entry.
select tests.register_business_for(:'user_owner', 'Comercio') as owner \gset business_
select results_eq(
  format('select role::text from public.business_members where user_id = %L', :'user_owner'),
  $$values ('owner')$$,
  'the user becomes the owner'
);
select results_eq(
  format('select type from public.outbox_events where business_id = %L', :'business_owner'),
  $$values ('BusinessRegistered')$$,
  'the BusinessRegistered event is in the outbox'
);
select results_eq(
  format('select action from public.audit_log where business_id = %L', :'business_owner'),
  $$values ('business.register')$$,
  'the sign-up is audited'
);
select results_eq(
  format('select category from public.businesses where id = %L', :'business_owner'),
  $$values ('cafe')$$,
  'the category chosen at sign-up is saved'
);
select throws_ok(
  format($$update public.businesses set category = 'casino' where id = %L$$, :'business_owner'),
  '23514',
  null,
  'a category outside the list is refused'
);

-- A second sign-up for the same user is rejected and leaves nothing behind.
select tests.authenticate_as(:'user_owner');
select throws_ok(
  $$select public.register_business(gen_random_uuid(), 'Otro', 'es', null, gen_random_uuid(), '{}', now(), null, null)$$,
  '23505',
  null,
  'a user cannot register a second business'
);
select tests.as_postgres();
select results_eq(
  format('select count(*)::int from public.business_members where user_id = %L', :'user_owner'),
  'values (1)',
  'the owner still has exactly one business'
);

-- Superadmin: the platform_admins row is not enough without MFA (aal2).
insert into public.job_failures (job, error, attempts) values ('sync-wallet', 'timeout', 5);
insert into public.platform_admins (user_id) values (:'user_admin');

select tests.authenticate_as(:'user_admin', 'aal1');
select is_empty('select 1 from public.job_failures', 'a superadmin without MFA sees no job failures');
select is_empty('select 1 from public.businesses', 'a superadmin without MFA sees no businesses');

select tests.authenticate_as(:'user_admin', 'aal2');
select isnt_empty('select 1 from public.job_failures', 'a superadmin with MFA sees job failures');

select * from finish();
rollback;

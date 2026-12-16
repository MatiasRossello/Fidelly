-- Anonymous visitors have no access; the audit log is append-only for everyone.
begin;
select plan(11);

select tests.create_user('owner-a@fidelly.test') as a \gset user_
select tests.register_business_for(:'user_a', 'Comercio A') as a \gset business_

-- Anonymous: no privileges on any table, no access to sign-up.
select tests.as_anon();
select throws_ok('select * from public.businesses', '42501', null, 'anon cannot read businesses');
select throws_ok('select * from public.business_members', '42501', null, 'anon cannot read members');
select throws_ok('select * from public.platform_admins', '42501', null, 'anon cannot read platform admins');
select throws_ok('select * from public.audit_log', '42501', null, 'anon cannot read the audit log');
select throws_ok('select * from public.outbox_events', '42501', null, 'anon cannot read the outbox');
select throws_ok('select * from public.job_failures', '42501', null, 'anon cannot read job failures');
select throws_ok(
  $$select public.register_business(gen_random_uuid(), 'X', 'es', null, gen_random_uuid(), '{}', now(), null, null)$$,
  '42501',
  null,
  'anon cannot call register_business'
);

-- Owner: no update/delete on the audit log.
select tests.authenticate_as(:'user_a');
select throws_ok('update public.audit_log set action = $$tampered$$', '42501', null, 'an owner cannot update the audit log');
select throws_ok('delete from public.audit_log', '42501', null, 'an owner cannot delete from the audit log');

-- Even the table owner is stopped by the append-only trigger.
select tests.as_postgres();
select throws_ok(
  'update public.audit_log set action = $$tampered$$',
  '42501',
  'audit_log is append-only',
  'not even the table owner can update the audit log'
);
select throws_ok(
  'delete from public.audit_log',
  '42501',
  'audit_log is append-only',
  'not even the table owner can delete from the audit log'
);

select * from finish();
rollback;

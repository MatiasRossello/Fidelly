-- A business owner cannot read or write another business's data (FASES.md, Fase 0, criterion 5).
begin;
select plan(13);

select tests.create_user('owner-a@fidelly.test') as a \gset user_
select tests.create_user('owner-b@fidelly.test') as b \gset user_
select tests.register_business_for(:'user_a', 'Comercio A') as a \gset business_
select tests.register_business_for(:'user_b', 'Comercio B') as b \gset business_

-- Owner A
select tests.authenticate_as(:'user_a');

select results_eq(
  'select id from public.businesses',
  format('values (%L::uuid)', :'business_a'),
  'A only sees its own business'
);
select is_empty(
  format('select 1 from public.businesses where id = %L', :'business_b'),
  'A cannot read business B'
);
select is_empty(
  format('select 1 from public.audit_log where business_id = %L', :'business_b'),
  'A cannot read the audit log of B'
);
select isnt_empty(
  format('select 1 from public.audit_log where business_id = %L', :'business_a'),
  'A reads its own audit log'
);
select is_empty(
  format('select 1 from public.business_members where business_id = %L', :'business_b'),
  'A cannot read the members of B'
);
select is_empty(
  format($$update public.businesses set name = 'Hackeado' where id = %L returning id$$, :'business_b'),
  'A cannot update business B'
);
select isnt_empty(
  format($$update public.businesses set name = 'Comercio A2' where id = %L returning id$$, :'business_a'),
  'A can update its own business'
);
select throws_ok(
  format($$update public.businesses set status = 'suspended' where id = %L$$, :'business_a'),
  '42501',
  null,
  'A cannot change its own business status'
);
select throws_ok(
  format(
    $$insert into public.audit_log (business_id, actor_user_id, actor_kind, action, entity)
      values (%L, %L, 'owner', 'x', 'business')$$,
    :'business_b', :'user_a'
  ),
  '42501',
  null,
  'A cannot write into the audit log of B'
);
select throws_ok(
  format(
    $$insert into public.audit_log (business_id, actor_user_id, actor_kind, action, entity)
      values (%L, %L, 'owner', 'x', 'business')$$,
    :'business_a', :'user_b'
  ),
  '42501',
  null,
  'A cannot write audit entries impersonating another user'
);
select lives_ok(
  format(
    $$insert into public.audit_log (business_id, actor_user_id, actor_kind, action, entity)
      values (%L, %L, 'owner', 'business.update', 'business')$$,
    :'business_a', :'user_a'
  ),
  'A writes audit entries for its own business'
);
select throws_ok(
  format(
    $$insert into public.outbox_events (id, business_id, type, payload, occurred_at)
      values (gen_random_uuid(), %L, 'x', '{}', now())$$,
    :'business_b'
  ),
  '42501',
  null,
  'A cannot write events for B'
);
select is_empty('select 1 from public.job_failures', 'an owner cannot read job failures');

select * from finish();
rollback;

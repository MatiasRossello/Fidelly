-- Fase 3: stamps, redemptions and notification counters isolated per business; the database
-- keeps one key per operation, one redemption per cycle and its own timestamps (FASES.md, Fase 3).
begin;
select plan(21);

select tests.create_user('owner-a-f3@fidelly.test') as a \gset user_
select tests.create_user('owner-b-f3@fidelly.test') as b \gset user_
select tests.register_business_for(:'user_a', 'Comercio A') as a \gset business_
select tests.register_business_for(:'user_b', 'Comercio B') as b \gset business_

select gen_random_uuid() as a \gset branch_
select gen_random_uuid() as a \gset program_
select gen_random_uuid() as a \gset card_
select gen_random_uuid() as key \gset op_

select tests.authenticate_as(:'user_a');
insert into public.branches (id, business_id, name, street, street_number, city, province, postal_code)
values (:'branch_a', :'business_a', 'Centro', 'Corrientes', '1234', 'CABA', 'caba', 'C1043AAZ');
insert into public.programs (id, business_id, branch_id, name, stamps_required, reward_description,
  background_color, foreground_color, label_color, stamp_icon, status, activated_at)
values (:'program_a', :'business_a', :'branch_a', 'Café', 3, 'Un café', '#603BC2', '#FFFFFF',
  '#FFE08A', 'coffee', 'active', now());

select tests.as_anon();
select public.enroll_customer(
  :'branch_a', :'program_a', gen_random_uuid(), 'Ana', 'Pérez', 'ana-f3@example.com', '1990-05-20',
  '2026-12-16', null, :'card_a', repeat('f', 43), 'apple', gen_random_uuid());

select tests.as_postgres();
insert into public.apple_passes (card_id, business_id, serial_number, auth_token_hash, updated_at)
values (:'card_a', :'business_a', 'serial-f3-0000001', decode(repeat('00', 32), 'hex'), '2026-01-01');

-- The owner stamps their own card.
select tests.authenticate_as(:'user_a');
select lives_ok(
  format($$update public.cards set stamps = 1 where id = %L$$, :'card_a'),
  'the owner updates the progress of their card');
select lives_ok(
  format($$update public.cards set platform = 'apple' where id = %L$$, :'card_a'),
  'the owner moves a reissued card to another wallet');
select lives_ok(
  format($$insert into public.stamp_events (id, business_id, card_id, cycle, delta, kind, idempotency_key)
    values (gen_random_uuid(), %L, %L, 1, 1, 'scan', %L)$$, :'business_a', :'card_a', :'op_key'),
  'the owner records the stamp in the history');
select throws_ok(
  format($$insert into public.stamp_events (id, business_id, card_id, cycle, delta, kind, idempotency_key)
    values (gen_random_uuid(), %L, %L, 1, 1, 'scan', %L)$$, :'business_a', :'card_a', :'op_key'),
  '23505', null, 'the same idempotency key cannot be used twice');
select gen_random_uuid() as backdated \gset op_
insert into public.stamp_events (id, business_id, card_id, cycle, delta, kind, reason, idempotency_key, created_at)
values (:'op_backdated', :'business_a', :'card_a', 1, 1, 'manual', 'Prueba de fecha', gen_random_uuid(), '2020-01-01');
select ok(
  (select created_at > '2026-01-01' from public.stamp_events where id = :'op_backdated'),
  'the panel cannot backdate the history: the database sets the date');
select throws_ok(
  format($$update public.cards set last_stamp_at = null where id = %L$$, :'card_a'),
  '42501', null, 'the panel cannot reset the minimum time');
select throws_ok(
  format($$update public.cards set public_token = repeat('x', 43) where id = %L$$, :'card_a'),
  '42501', null, 'the panel cannot change the token in the QR');
select throws_ok(
  format($$insert into public.stamp_events (id, business_id, card_id, cycle, delta, kind, idempotency_key)
    values (gen_random_uuid(), %L, %L, 1, 2, 'manual', gen_random_uuid())$$, :'business_a', :'card_a'),
  '23514', null, 'a manual adjustment needs a reason');
select throws_ok(
  format($$insert into public.stamp_events (id, business_id, card_id, cycle, delta, kind, idempotency_key)
    values (gen_random_uuid(), %L, %L, 1, 3, 'scan', gen_random_uuid())$$, :'business_a', :'card_a'),
  '23514', null, 'a scan adds exactly one stamp');

select tests.as_postgres();
select ok(
  (select last_stamp_at is not null from public.cards where id = :'card_a'),
  'a scanned stamp sets the last stamp time');
select ok(
  (select updated_at > '2026-01-02' from public.apple_passes where card_id = :'card_a'),
  'a change of progress makes the Apple pass newer');

-- Another business sees and changes nothing.
select tests.authenticate_as(:'user_b');
select is((select count(*)::int from public.stamp_events), 0, 'another business reads no history');
select is((select count(*)::int from public.redemptions), 0, 'another business reads no redemptions');
update public.cards set stamps = 30 where id = :'card_a';
select throws_ok(
  format($$insert into public.stamp_events (id, business_id, card_id, cycle, delta, kind, idempotency_key)
    values (gen_random_uuid(), %L, %L, 1, 1, 'scan', gen_random_uuid())$$, :'business_a', :'card_a'),
  '42501', null, 'another business cannot stamp the card under its owner''s business');
select throws_ok(
  format($$insert into public.stamp_events (id, business_id, card_id, cycle, delta, kind, idempotency_key)
    values (gen_random_uuid(), %L, %L, 1, 1, 'scan', gen_random_uuid())$$, :'business_b', :'card_a'),
  '23503', null, 'another business cannot stamp the card under its own business');
select tests.as_postgres();
select is((select stamps::int from public.cards where id = :'card_a'), 1,
  'the update from another business changed nothing');

-- One redemption per cycle.
select gen_random_uuid() as first \gset redeem_
insert into public.stamp_events (id, business_id, card_id, cycle, delta, kind, idempotency_key)
values (:'redeem_first', :'business_a', :'card_a', 1, -3, 'redeem', gen_random_uuid());
insert into public.redemptions (stamp_event_id, business_id, card_id, cycle)
values (:'redeem_first', :'business_a', :'card_a', 1);
select gen_random_uuid() as second \gset redeem_
insert into public.stamp_events (id, business_id, card_id, cycle, delta, kind, idempotency_key)
values (:'redeem_second', :'business_a', :'card_a', 1, -3, 'redeem', gen_random_uuid());
select throws_ok(
  format($$insert into public.redemptions (stamp_event_id, business_id, card_id, cycle)
    values (%L, %L, %L, 1)$$, :'redeem_second', :'business_a', :'card_a'),
  '23505', null, 'a cycle is redeemed only once');

-- Notification counters belong to the jobs.
insert into public.pass_notifications (event_id, business_id, card_id, platform)
values (gen_random_uuid(), :'business_a', :'card_a', 'google');
select tests.authenticate_as(:'user_a');
select throws_ok('select count(*) from public.pass_notifications', '42501', null,
  'owners cannot read the notification counters');
select throws_ok(
  format($$insert into public.pass_notifications (event_id, business_id, card_id, platform)
    values (gen_random_uuid(), %L, %L, 'google')$$, :'business_a', :'card_a'),
  '42501', null, 'owners cannot write the notification counters');
select tests.as_anon();
select throws_ok('select count(*) from public.stamp_events', '42501', null,
  'anon cannot read the history');
select throws_ok(
  format($$update public.cards set stamps = 5 where id = %L$$, :'card_a'),
  '42501', null, 'anon cannot change a card');

select * from finish();
rollback;

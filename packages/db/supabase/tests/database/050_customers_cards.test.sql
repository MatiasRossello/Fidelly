-- Fase 2: anonymous sign-up through the program link; customers, cards and passes isolated per
-- business; one card in progress per customer and branch (FASES.md, Fase 2).
begin;
select plan(26);

select tests.create_user('owner-a-f2@fidelly.test') as a \gset user_
select tests.create_user('owner-b-f2@fidelly.test') as b \gset user_
select tests.register_business_for(:'user_a', 'Comercio A') as a \gset business_
select tests.register_business_for(:'user_b', 'Comercio B') as b \gset business_

select gen_random_uuid() as a \gset branch_
select gen_random_uuid() as b \gset branch_
select gen_random_uuid() as a \gset program_
select gen_random_uuid() as draft \gset program_

select tests.authenticate_as(:'user_a');
insert into public.branches (id, business_id, name, street, street_number, city, province, postal_code)
values (:'branch_a', :'business_a', 'Centro', 'Corrientes', '1234', 'CABA', 'caba', 'C1043AAZ');
insert into public.programs (id, business_id, branch_id, name, stamps_required, reward_description,
  background_color, foreground_color, label_color, stamp_icon, status, activated_at)
values (:'program_a', :'business_a', :'branch_a', 'Café', 10, 'Un café', '#603BC2', '#FFFFFF',
  '#FFE08A', 'coffee', 'active', now());
select tests.authenticate_as(:'user_b');
insert into public.branches (id, business_id, name, street, street_number, city, province, postal_code)
values (:'branch_b', :'business_b', 'Norte', 'Cabildo', '2000', 'CABA', 'caba', '1428');
insert into public.programs (id, business_id, branch_id, name, stamps_required, reward_description,
  background_color, foreground_color, label_color, stamp_icon)
values (:'program_draft', :'business_b', :'branch_b', 'Borrador', 8, 'Algo', '#603BC2', '#FFFFFF',
  '#FFE08A', 'star');
select tests.as_postgres();

select join_code as a from public.programs where id = :'program_a' \gset code_
select join_code as b from public.programs where id = :'program_draft' \gset code_

select matches(:'code_a'::text, '^[a-z2-7]{10}$', 'every program gets a base32 join code');
select isnt(:'code_a'::text, :'code_b'::text, 'join codes differ between programs');

-- A second program of the same branch gets its own code, so each QR belongs to one program.
select tests.authenticate_as(:'user_a');
insert into public.programs (id, business_id, branch_id, name, stamps_required, reward_description,
  background_color, foreground_color, label_color, stamp_icon)
values (gen_random_uuid(), :'business_a', :'branch_a', 'Otro', 5, 'Algo', '#603BC2',
  '#FFFFFF', '#FFE08A', 'star');
select tests.as_postgres();
select is(
  (select count(distinct join_code)::int from public.programs where branch_id = :'branch_a'),
  2,
  'two programs of one branch have two different join codes');

-- The sign-up page and form run as anon.
select tests.as_anon();
select is(
  (public.signup_branch(:'code_a') -> 'program' ->> 'id'),
  :'program_a'::text,
  'anon sees the active program of the branch');
select is(
  (public.signup_branch(:'code_a') -> 'branch' ->> 'name'),
  'Centro',
  'anon sees the branch name');
select ok(
  public.signup_branch(:'code_a') -> 'business' ->> 'name' = 'Comercio A'
    and not (public.signup_branch(:'code_a') -> 'business') ? 'contact_email',
  'anon sees only the public fields of the business');
select ok(public.signup_branch('zzzzzzzzzz') is null, 'an unknown code finds nothing');
select ok(
  public.signup_branch(:'code_b') -> 'program' = 'null'::jsonb,
  'a draft program shows none (drafts stay hidden)');

select gen_random_uuid() as one \gset customer_
select gen_random_uuid() as one \gset card_
select is(
  public.enroll_customer(
    :'branch_a', :'program_a', :'customer_one', 'Ana', 'Pérez', 'ana@example.com', '1990-05-20',
    '2026-12-15', null, :'card_one', repeat('a', 43), 'google', gen_random_uuid()),
  'issued',
  'anon enrolls a new customer');
select is(
  public.enroll_customer(
    :'branch_a', :'program_a', gen_random_uuid(), 'Otra', 'Persona', 'ana@example.com', '1980-01-01',
    '2026-12-15', null, gen_random_uuid(), repeat('b', 43), 'apple', gen_random_uuid()),
  'existing',
  'the same email in the same branch answers existing');
select throws_ok(
  format($$select public.enroll_customer(%L, %L, gen_random_uuid(), 'Ana', 'P', 'b@example.com',
    '1990-05-20', '2026-12-15', null, gen_random_uuid(), repeat('c', 43), null, gen_random_uuid())$$, :'branch_b', :'program_draft'),
  'FL002', null, 'a branch without an active program refuses the sign-up');
select throws_ok(
  format($$select public.enroll_customer(%L, %L, gen_random_uuid(), 'Ana', 'P', 'b@example.com',
    '1990-05-20', '2026-12-15', null, gen_random_uuid(), repeat('c', 43), null, gen_random_uuid())$$, :'branch_b', :'program_a'),
  'FL002', null, 'a program of another branch cannot be enrolled into');
select throws_ok(
  format($$select public.enroll_customer(%L, %L, gen_random_uuid(), 'Ana', 'P', 'Mayus@Example.com',
    '1990-05-20', '2026-12-15', null, gen_random_uuid(), repeat('d', 43), null, gen_random_uuid())$$, :'branch_a', :'program_a'),
  '23514', null, 'emails are stored lower-cased only');

-- anon never reads a table.
select throws_ok('select 1 from public.customers', '42501', null, 'anon cannot read customers');
select throws_ok('select 1 from public.cards', '42501', null, 'anon cannot read cards');
select throws_ok('select 1 from public.apple_passes', '42501', null, 'anon cannot read passes');
select tests.as_postgres();

select results_eq(
  format('select count(*)::int from public.cards where branch_id = %L', :'branch_a'),
  array[1],
  'the repeated email did not create a second card');
select results_eq(
  format($$select count(*)::int from public.outbox_events where business_id = %L and type = 'CardIssued'$$,
         :'business_a'),
  array[1],
  'one CardIssued event in the outbox, written with the card');
select is(
  (select payload from public.outbox_events where business_id = :'business_a' and type = 'CardIssued'),
  jsonb_build_object('cardId', :'card_one'::uuid, 'programId', :'program_a'::uuid,
                     'branchId', :'branch_a'::uuid, 'platform', 'google'),
  'the event is built by the database from the card it wrote');

-- One card in progress per customer and branch.
select throws_ok(
  format($$insert into public.cards (id, business_id, branch_id, program_id, customer_id, public_token)
           values (gen_random_uuid(), %L, %L, %L, %L, repeat('e', 43))$$,
         :'business_a', :'branch_a', :'program_a', :'customer_one'),
  '23505', null, 'a second card in progress for the same customer and branch is refused');
-- A card cannot mix branches: its program and its customer must share its branch.
select throws_ok(
  format($$insert into public.cards (id, business_id, branch_id, program_id, customer_id, public_token)
           values (gen_random_uuid(), %L, %L, %L, %L, repeat('f', 43))$$,
         :'business_b', :'branch_b', :'program_a', :'customer_one'),
  '23503', null, 'a card cannot point at a program or customer of another branch');

-- Owners read only their own customers and cards; nobody writes from the panel.
select tests.authenticate_as(:'user_a');
select results_eq('select count(*)::int from public.customers', array[1], 'A reads its customer');
select tests.authenticate_as(:'user_b');
select is_empty('select 1 from public.customers', 'B cannot read the customers of A');
select is_empty('select 1 from public.cards', 'B cannot read the cards of A');
select throws_ok(
  format($$update public.cards set public_token = repeat('z', 43) where id = %L$$, :'card_one'),
  '42501', null, 'owners cannot change the token, links or dates of a card');
select throws_ok(
  'select auth_token_hash from public.apple_passes',
  '42501', null, 'owners never read the Apple auth token hashes');

select * from finish();
rollback;

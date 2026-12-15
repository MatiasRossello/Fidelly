-- Fase 1: branches, opening hours, programs and brand assets are isolated per business,
-- one active program per branch and no overlapping hours (FASES.md, Fase 1).
begin;
select plan(22);

select tests.create_user('owner-a-f1@fidelly.test') as a \gset user_
select tests.create_user('owner-b-f1@fidelly.test') as b \gset user_
select tests.register_business_for(:'user_a', 'Comercio A') as a \gset business_
select tests.register_business_for(:'user_b', 'Comercio B') as b \gset business_

select gen_random_uuid() as a \gset branch_
select gen_random_uuid() as b \gset branch_
select gen_random_uuid() as one \gset program_
select gen_random_uuid() as two \gset program_

-- Each owner creates a branch, its hours and a program.
select tests.authenticate_as(:'user_a');
insert into public.branches (id, business_id, name, street, street_number, city, province, postal_code)
values (:'branch_a', :'business_a', 'Centro', 'Corrientes', '1234', 'CABA', 'caba', 'C1043AAZ');
insert into public.branch_hours (branch_id, business_id, weekday, opens_minute, closes_minute)
values (:'branch_a', :'business_a', 1, 480, 780), (:'branch_a', :'business_a', 1, 960, 1200);
insert into public.programs (id, business_id, branch_id, name, stamps_required, reward_description,
  background_color, foreground_color, label_color, stamp_icon)
values
  (:'program_one', :'business_a', :'branch_a', 'Uno', 10, 'Café', '#603BC2', '#FFFFFF', '#FFE08A', 'coffee'),
  (:'program_two', :'business_a', :'branch_a', 'Dos', 10, 'Café', '#603BC2', '#FFFFFF', '#FFE08A', 'coffee');

select tests.authenticate_as(:'user_b');
insert into public.branches (id, business_id, name, street, street_number, city, province, postal_code)
values (:'branch_b', :'business_b', 'Norte', 'Cabildo', '2000', 'CABA', 'caba', '1428');

-- Owner B cannot see nor touch A.
select is_empty(format('select 1 from public.branches where business_id = %L', :'business_a'),
  'B cannot read the branches of A');
select is_empty(format('select 1 from public.branch_hours where business_id = %L', :'business_a'),
  'B cannot read the hours of A');
select is_empty(format('select 1 from public.programs where business_id = %L', :'business_a'),
  'B cannot read the programs of A');
select is_empty(
  format($$update public.branches set name = 'Hackeada' where id = %L returning id$$, :'branch_a'),
  'B cannot update a branch of A');
select is_empty(
  format($$update public.programs set name = 'Hackeado' where id = %L returning id$$, :'program_one'),
  'B cannot update a program of A');
select is_empty(
  format('delete from public.branch_hours where business_id = %L returning branch_id', :'business_a'),
  'B cannot delete the hours of A');
select throws_ok(
  format($$insert into public.branches (id, business_id, name, street, street_number, city, province, postal_code)
           values (gen_random_uuid(), %L, 'Intrusa', 'X', '1', 'CABA', 'caba', '1000')$$, :'business_a'),
  '42501', null, 'B cannot create a branch in business A');
-- Mixing tenants: a program of B pointing at a branch of A breaks the composite foreign key.
select throws_ok(
  format($$insert into public.programs (id, business_id, branch_id, name, stamps_required, reward_description,
             background_color, foreground_color, label_color, stamp_icon)
           values (gen_random_uuid(), %L, %L, 'Cruzado', 10, 'Café', '#603BC2', '#FFFFFF', '#FFE08A', 'coffee')$$,
         :'business_b', :'branch_a'),
  '23503', null, 'a program cannot belong to a branch of another business');
select throws_ok(
  format($$delete from public.branches where id = %L$$, :'branch_b'),
  '42501', null, 'branches cannot be deleted (soft delete only)');
select throws_ok(
  format($$delete from public.programs where business_id = %L$$, :'business_b'),
  '42501', null, 'programs cannot be deleted (archive only)');

-- Owner A
select tests.authenticate_as(:'user_a');
select results_eq(
  format('select count(*)::int from public.branch_hours where branch_id = %L', :'branch_a'),
  'values (2)', 'A reads its split schedule');
select throws_ok(
  format($$insert into public.branch_hours (branch_id, business_id, weekday, opens_minute, closes_minute)
           values (%L, %L, 1, 700, 1000)$$, :'branch_a', :'business_a'),
  '23P01', null, 'overlapping hours are rejected by the database');
select lives_ok(
  format($$insert into public.branch_hours (branch_id, business_id, weekday, opens_minute, closes_minute)
           values (%L, %L, 1, 1200, 1440)$$, :'branch_a', :'business_a'),
  'a range that starts when another ends does not overlap');
select lives_ok(
  format($$update public.programs set status = 'active', activated_at = now() where id = %L$$, :'program_one'),
  'A activates a program');
select throws_ok(
  format($$update public.programs set status = 'active', activated_at = now() where id = %L$$, :'program_two'),
  '23505', null, 'a second active program in the same branch is rejected');
select throws_ok(
  format($$update public.businesses set logo_path = %L where id = %L$$,
         :'business_b' || '/logo.png', :'business_a'),
  '23514', null, 'the business logo must live in its own folder');

-- Storage: brand assets are written only inside the business folder, and never rewritten:
-- an image used by a live pass cannot change behind the audit log.
select is(
  (select count(*)::int from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and cmd in ('UPDATE', 'DELETE', 'ALL')),
  0,
  'no policy lets anyone update or delete stored objects');
select lives_ok(
  format($$insert into storage.objects (bucket_id, name, owner_id) values ('brand-assets', %L, %L)$$,
         :'business_a' || '/logo-1.png', :'user_a'),
  'A writes into its own folder');
select throws_ok(
  format($$insert into storage.objects (bucket_id, name, owner_id) values ('brand-assets', %L, %L)$$,
         :'business_b' || '/logo-1.png', :'user_a'),
  '42501', null, 'A cannot write into the folder of B');
select throws_ok(
  format($$insert into storage.objects (bucket_id, name, owner_id) values ('brand-assets', %L, %L)$$,
         'not-a-uuid/logo.png', :'user_a'),
  '42501', null, 'paths outside a business folder are rejected');

-- Anonymous visitors see nothing.
select tests.as_anon();
select throws_ok('select 1 from public.branches', '42501', null, 'anon cannot read branches');
select throws_ok('select 1 from public.programs', '42501', null, 'anon cannot read programs');

select * from finish();
rollback;

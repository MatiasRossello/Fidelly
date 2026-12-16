-- Fase 4: tags isolated per business, erasure as the only change an owner makes to a customer,
-- and aggregations that only count the caller's own rows (FASES.md, Fase 4).
begin;
select plan(18);

select tests.create_user('owner-a-f4@fidelly.test') as a \gset user_
select tests.create_user('owner-b-f4@fidelly.test') as b \gset user_
select tests.register_business_for(:'user_a', 'Comercio A') as a \gset business_
select tests.register_business_for(:'user_b', 'Comercio B') as b \gset business_

select gen_random_uuid() as a \gset branch_
select gen_random_uuid() as a \gset program_
select gen_random_uuid() as a \gset card_
select gen_random_uuid() as a \gset customer_
select gen_random_uuid() as a \gset tag_
select gen_random_uuid() as b \gset tag_

select tests.authenticate_as(:'user_a');
insert into public.branches (id, business_id, name, street, street_number, city, province, postal_code)
values (:'branch_a', :'business_a', 'Centro', 'Corrientes', '1234', 'CABA', 'caba', 'C1043AAZ');
insert into public.programs (id, business_id, branch_id, name, stamps_required, reward_description,
  background_color, foreground_color, label_color, stamp_icon, status, activated_at)
values (:'program_a', :'business_a', :'branch_a', 'Café', 3, 'Un café', '#603BC2', '#FFFFFF',
  '#FFE08A', 'coffee', 'active', now());

select tests.as_anon();
select public.enroll_customer(
  :'branch_a', :'program_a', :'customer_a', 'Ana', 'Pérez', 'ana-f4@example.com', '1990-05-20',
  '2026-12-16', null, :'card_a', repeat('g', 43), 'google', gen_random_uuid());

-- Tags: the owner names them and puts them on their customers.
select tests.authenticate_as(:'user_a');
select lives_ok(
  format($$insert into public.tags (id, business_id, name) values (%L, %L, 'VIP')$$, :'tag_a', :'business_a'),
  'the owner creates a tag');
select throws_ok(
  format($$insert into public.tags (id, business_id, name) values (gen_random_uuid(), %L, 'vip')$$, :'business_a'),
  '23505', null, 'tag names are unique per business, whatever the case');
select lives_ok(
  format($$insert into public.customer_tags (customer_id, tag_id, business_id) values (%L, %L, %L)$$,
    :'customer_a', :'tag_a', :'business_a'),
  'the owner tags their customer');
select throws_ok(
  format($$insert into public.tags (id, business_id, name) values (gen_random_uuid(), %L, 'Ajena')$$, :'business_b'),
  '42501', null, 'the owner cannot create tags for another business');

select tests.authenticate_as(:'user_b');
insert into public.tags (id, business_id, name) values (:'tag_b', :'business_b', 'VIP');
select is((select count(*)::int from public.tags), 1, 'another business sees only its own tags');
select is((select count(*)::int from public.customer_tags), 0, 'another business sees no tagged customers');
select throws_ok(
  format($$insert into public.customer_tags (customer_id, tag_id, business_id) values (%L, %L, %L)$$,
    :'customer_a', :'tag_b', :'business_b'),
  '23503', null, 'a tag cannot be put on a customer of another business');
select is_empty(
  format($$delete from public.tags where id = %L returning id$$, :'tag_a'),
  'another business cannot delete the tag');

-- Erasure: the only change an owner makes to a customer.
select tests.authenticate_as(:'user_a');
select throws_ok(
  format($$update public.customers set email = 'otra@example.com' where id = %L$$, :'customer_a'),
  '42501', null, 'the owner cannot edit the customer''s data');
select throws_ok(
  format($$update public.customers set privacy_accepted_at = now() where id = %L$$, :'customer_a'),
  '42501', null, 'the owner cannot rewrite the privacy acceptance');

select tests.authenticate_as(:'user_b');
select is_empty(
  format($$update public.customers set first_name = null, last_name = null, email = null,
    birth_date = null, erased_at = now() where id = %L returning id$$, :'customer_a'),
  'another business cannot erase the customer');

select tests.authenticate_as(:'user_a');
select lives_ok(
  format($$update public.customers set first_name = null, last_name = null, email = null,
    birth_date = null, marketing_consent_at = null, marketing_text_version = null,
    erased_at = '2020-01-01' where id = %L$$, :'customer_a'),
  'the owner erases their customer');
select ok(
  (select erased_at > '2026-01-01' from public.customers where id = :'customer_a'),
  'the database sets the erasure date');
select throws_ok(
  format($$update public.customers set first_name = 'Ana', last_name = 'P', email = 'a@example.com',
    birth_date = '1990-01-01', erased_at = null where id = %L$$, :'customer_a'),
  '42501', null, 'an erasure cannot be undone');

-- Aggregations count only the caller's business.
select is(
  (select customers_total::int from public.insights_summary(now() - interval '1 day', now() + interval '1 day')),
  1, 'the owner counts their customer (erased ones included)');
select tests.authenticate_as(:'user_b');
select is(
  (select customers_total::int from public.insights_summary(now() - interval '1 day', now() + interval '1 day', :'branch_a')),
  0, 'another business counts nothing, even naming the branch');
select is(
  (select count(*)::int from public.insights_branches(now() - interval '1 day', now() + interval '1 day')),
  0, 'another business compares none of the branches');

select tests.as_anon();
select throws_ok(
  $$select * from public.insights_summary(now() - interval '1 day', now())$$,
  '42501', null, 'anonymous visitors cannot run the aggregations');

select * from finish();
rollback;

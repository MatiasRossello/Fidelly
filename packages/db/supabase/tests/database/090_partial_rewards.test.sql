-- Partial rewards on programs, the new stamp icons and the business-wide birthday benefit
-- (ADR 0011): the database keeps the rules whatever the application sends.
begin;
select plan(12);

select tests.create_user('owner-a-pr@fidelly.test') as a \gset user_
select tests.create_user('owner-b-pr@fidelly.test') as b \gset user_
select tests.register_business_for(:'user_a', 'Comercio A') as a \gset business_
select tests.register_business_for(:'user_b', 'Comercio B') as b \gset business_
select gen_random_uuid() as a \gset branch_
select gen_random_uuid() as a \gset program_

select tests.authenticate_as(:'user_a');
insert into public.branches (id, business_id, name, street, street_number, city, province, postal_code)
values (:'branch_a', :'business_a', 'Centro', 'Corrientes', '1234', 'CABA', 'caba', 'C1043AAZ');
insert into public.programs (id, business_id, branch_id, name, stamps_required, reward_description,
  background_color, foreground_color, label_color, stamp_icon)
values (:'program_a', :'business_a', :'branch_a', 'Café', 10, 'Un café', '#603BC2', '#FFFFFF',
  '#FFE08A', 'croissant');

select lives_ok(
  format($$update public.programs set milestones = '[{"stamp": 3, "reward": "10 %% off"},
    {"stamp": 7, "reward": "Una medialuna"}]' where id = %L$$, :'program_a'),
  'partial rewards before the final stamp are saved');
select is(
  (select jsonb_array_length(milestones) from public.programs where id = :'program_a'), 2,
  'both partial rewards are kept');

select throws_ok(
  format($$update public.programs set milestones = '[{"stamp": 10, "reward": "Otro café"}]'
    where id = %L$$, :'program_a'),
  '23514', null, 'a partial reward at the final stamp is refused');
select throws_ok(
  format($$update public.programs set milestones = '[{"stamp": 3, "reward": "A"},
    {"stamp": 3, "reward": "B b"}]' where id = %L$$, :'program_a'),
  '23514', null, 'a one-letter reward or two rewards on one stamp are refused');
select throws_ok(
  format($$update public.programs set milestones = '[{"stamp": "3", "reward": "10 %% off"}]'
    where id = %L$$, :'program_a'),
  '23514', null, 'a stamp written as text is refused');
select throws_ok(
  format($$update public.programs set milestones = (select jsonb_agg(jsonb_build_object(
    'stamp', n, 'reward', 'Premio')) from generate_series(1, 6) n) where id = %L$$, :'program_a'),
  '23514', null, 'more than 5 partial rewards are refused');
select throws_ok(
  format($$update public.programs set milestones = '{"stamp": 3}' where id = %L$$, :'program_a'),
  null, null, 'an object instead of a list is refused');
select throws_ok(
  format($$update public.programs set stamp_icon = 'rocket' where id = %L$$, :'program_a'),
  '23514', null, 'an unknown stamp icon is refused');

-- Birthday benefit: the owner edits their business only, and an enabled benefit needs a text.
select lives_ok(
  format($$update public.businesses set birthday_enabled = true,
    birthday_text = '50 %% off en tu cumple', birthday_valid_days = 10 where id = %L$$,
    :'business_a'),
  'the owner turns on the birthday benefit of their business');
select throws_ok(
  format($$update public.businesses set birthday_text = ' ' where id = %L$$, :'business_a'),
  '23514', null, 'an enabled benefit without text is refused');

update public.businesses set birthday_enabled = true, birthday_text = 'Ajeno'
where id = :'business_b';
select is(
  (select birthday_enabled from public.businesses where id = :'business_b'), null,
  'another business is not even visible');

select tests.as_postgres();
select is(
  (select birthday_enabled from public.businesses where id = :'business_b'), false,
  'another business keeps its birthday benefit untouched');

select * from finish();
rollback;

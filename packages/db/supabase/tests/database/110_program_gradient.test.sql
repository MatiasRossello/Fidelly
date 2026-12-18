-- The card gradient (ADR 0014): both ends or none, as #RRGGBB.
begin;
select plan(4);

select tests.create_user('owner-a-gr@fidelly.test') as a \gset user_
select tests.register_business_for(:'user_a', 'Comercio A') as a \gset business_
select gen_random_uuid() as a \gset branch_
select gen_random_uuid() as a \gset program_

select tests.authenticate_as(:'user_a');
insert into public.branches (id, business_id, name, street, street_number, city, province, postal_code)
values (:'branch_a', :'business_a', 'Centro', 'Corrientes', '1234', 'CABA', 'caba', 'C1043AAZ');
insert into public.programs (id, business_id, branch_id, name, stamps_required, reward_description,
  background_color, foreground_color, label_color, stamp_icon)
values (:'program_a', :'business_a', :'branch_a', 'Café', 10, 'Un café', '#603BC2', '#FFFFFF',
  '#FFE08A', 'coffee');

select is(
  (select gradient_from from public.programs where id = :'program_a'), null,
  'a program starts without a gradient');
select lives_ok(
  format($$update public.programs set gradient_from = '#603BC2', gradient_to = '#1D4E89'
    where id = %L$$, :'program_a'),
  'a gradient with both ends is saved');
select throws_ok(
  format($$update public.programs set gradient_to = null where id = %L$$, :'program_a'),
  '23514', null, 'half a gradient is refused');
select throws_ok(
  format($$update public.programs set gradient_from = 'violeta' where id = %L$$, :'program_a'),
  '23514', null, 'a gradient end must be #RRGGBB');

select * from finish();
rollback;

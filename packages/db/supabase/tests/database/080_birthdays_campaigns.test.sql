-- Fase 5: birthday benefits redeemable once, campaigns isolated per business and limited to one
-- per branch per day, deliveries and branch presence out of the panel's reach (FASES.md, Fase 5).
begin;
select plan(15);

select tests.create_user('owner-a-f5@fidelly.test') as a \gset user_
select tests.create_user('owner-b-f5@fidelly.test') as b \gset user_
select tests.register_business_for(:'user_a', 'Comercio A') as a \gset business_
select tests.register_business_for(:'user_b', 'Comercio B') as b \gset business_

select gen_random_uuid() as a \gset branch_
select gen_random_uuid() as a \gset program_
select gen_random_uuid() as a \gset card_
select gen_random_uuid() as a \gset customer_
select gen_random_uuid() as a \gset benefit_
select gen_random_uuid() as a \gset campaign_

select tests.authenticate_as(:'user_a');
insert into public.branches (id, business_id, name, street, street_number, city, province, postal_code)
values (:'branch_a', :'business_a', 'Centro', 'Corrientes', '1234', 'CABA', 'caba', 'C1043AAZ');
insert into public.programs (id, business_id, branch_id, name, stamps_required, reward_description,
  background_color, foreground_color, label_color, stamp_icon, status, activated_at)
values (:'program_a', :'business_a', :'branch_a', 'Café', 3, 'Un café', '#603BC2', '#FFFFFF',
  '#FFE08A', 'coffee', 'active', now());
-- The birthday benefit belongs to the business (ADR 0011).
update public.businesses set birthday_enabled = true, birthday_text = 'Un café de regalo'
where id = :'business_a';

select tests.as_anon();
select public.enroll_customer(
  :'branch_a', :'program_a', :'customer_a', 'Ana', 'Pérez', 'ana-f5@example.com', '1990-12-16',
  '2026-12-16', null, :'card_a', repeat('h', 43), 'google', gen_random_uuid());

-- Benefits are granted by the job (service_role), never by the panel.
select tests.authenticate_as(:'user_a');
select throws_ok(
  format($$insert into public.birthday_benefits (business_id, card_id, program_id, year,
    benefit_text, granted_at, expires_at) values (%L, %L, %L, 2026, 'x', now(), now() + interval '7 days')$$,
    :'business_a', :'card_a', :'program_a'),
  '42501', null, 'the owner cannot grant a birthday benefit');

select tests.as_postgres();
insert into public.birthday_benefits (id, business_id, card_id, program_id, year, benefit_text,
  granted_at, expires_at)
values (:'benefit_a', :'business_a', :'card_a', :'program_a', 2026, 'Un café de regalo', now(),
  now() + interval '7 days');
select throws_ok(
  format($$insert into public.birthday_benefits (business_id, card_id, program_id, year,
    benefit_text, granted_at, expires_at) values (%L, %L, %L, 2026, 'x', now(), now() + interval '7 days')$$,
    :'business_a', :'card_a', :'program_a'),
  '23505', null, 'one benefit per card and year');

-- Redemption: once, with the database's clock.
select tests.authenticate_as(:'user_b');
select is((select count(*)::int from public.birthday_benefits), 0, 'another business sees no benefits');
select is_empty(
  format($$update public.birthday_benefits set redeem_key = gen_random_uuid() where id = %L returning id$$,
    :'benefit_a'),
  'another business cannot redeem the benefit');

select tests.authenticate_as(:'user_a');
select isnt_empty(
  format($$update public.birthday_benefits set redeem_key = gen_random_uuid() where id = %L returning id$$,
    :'benefit_a'),
  'the owner redeems the benefit');
select isnt((select redeemed_at from public.birthday_benefits where id = :'benefit_a'), null,
  'the redemption date is set by the database');
select is_empty(
  format($$update public.birthday_benefits set redeem_key = gen_random_uuid() where id = %L returning id$$,
    :'benefit_a'),
  'a benefit cannot be redeemed twice');
select throws_ok(
  format($$update public.birthday_benefits set expires_at = now() + interval '1 year' where id = %L$$,
    :'benefit_a'),
  '42501', null, 'the owner cannot extend a benefit');

-- Campaigns: written by the owner, one per branch per local day.
select lives_ok(
  format($$insert into public.campaigns (id, business_id, branch_id, message, local_date, recipients)
    values (%L, %L, %L, '2x1 el viernes', '2026-12-16', 1)$$, :'campaign_a', :'business_a', :'branch_a'),
  'the owner sends a campaign');
select is((select local_date from public.campaigns where id = :'campaign_a'),
  (now() at time zone 'America/Argentina/Buenos_Aires')::date,
  'the campaign day is the database clock on the branch time zone, not the one sent');
select throws_ok(
  format($$insert into public.campaigns (id, business_id, branch_id, message, local_date, recipients)
    values (gen_random_uuid(), %L, %L, 'otra', '2030-01-01', 1)$$, :'business_a', :'branch_a'),
  '23505', null, 'a second campaign the same day is refused, even with another date');
select throws_ok(
  format($$update public.campaigns set status = 'sent' where id = %L$$, :'campaign_a'),
  '42501', null, 'the owner cannot mark a campaign as sent');
select throws_ok(
  format($$insert into public.campaign_deliveries (campaign_id, card_id, business_id, notified)
    values (%L, %L, %L, true)$$, :'campaign_a', :'card_a', :'business_a'),
  '42501', null, 'deliveries belong to the jobs');

select tests.authenticate_as(:'user_b');
select is((select count(*)::int from public.campaigns), 0, 'another business sees no campaigns');
select throws_ok(
  format($$insert into public.branch_presence (branch_id, business_id, location_published)
    values (%L, %L, true)$$, :'branch_a', :'business_a'),
  '42501', null, 'the panel cannot write branch presence');

select * from finish();
rollback;

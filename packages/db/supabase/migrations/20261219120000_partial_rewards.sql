-- Partial rewards along the card, more stamp icons, and the birthday benefit moves from each
-- program to the business (ADR 0011, CLAUDE.md §2.2 and §2.4).

-- ---------------------------------------------------------------------------
-- Partial rewards: [{ "stamp": 5, "reward": "10 % off" }, ...], before the final reward.
-- ---------------------------------------------------------------------------
create function private.valid_milestones(p_milestones jsonb, p_stamps_required smallint)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p_milestones) = 'array'
    and jsonb_array_length(p_milestones) <= 5
    and not exists (
      select 1
      from jsonb_array_elements(p_milestones) as m(value)
      -- CASE keeps the casts away from values of the wrong type (no short-circuit in SQL).
      where case
        when jsonb_typeof(m.value) = 'object'
          and jsonb_typeof(m.value -> 'stamp') = 'number'
          and jsonb_typeof(m.value -> 'reward') = 'string'
        then (m.value ->> 'stamp')::numeric <> trunc((m.value ->> 'stamp')::numeric)
          or (m.value ->> 'stamp')::numeric < 1
          or (m.value ->> 'stamp')::numeric >= p_stamps_required
          or char_length(m.value ->> 'reward') not between 2 and 60
        else true
      end
    )
    and (
      select count(distinct m.value -> 'stamp') = count(*)
      from jsonb_array_elements(p_milestones) as m(value)
    );
$$;
revoke all on function private.valid_milestones(jsonb, smallint) from public, anon;
grant execute on function private.valid_milestones(jsonb, smallint) to authenticated, service_role;

alter table public.programs
  add column milestones jsonb not null default '[]'::jsonb,
  add constraint programs_milestones_check
    check (private.valid_milestones(milestones, stamps_required));

-- ---------------------------------------------------------------------------
-- Stamp icons: same list as stampIcons in packages/domain (program/program.ts).
-- ---------------------------------------------------------------------------
alter table public.programs drop constraint programs_stamp_icon_check;
alter table public.programs add constraint programs_stamp_icon_check check (stamp_icon in (
  'stamp', 'coffee', 'star', 'heart', 'scissors', 'pizza', 'ice_cream', 'paw', 'gift', 'sparkles',
  'croissant', 'burger', 'cupcake', 'donut', 'beer', 'nail_polish', 'shirt', 'shopping_bag',
  'flower', 'dumbbell'
));

-- ---------------------------------------------------------------------------
-- Birthday benefit: one setting per business, the same all year round.
-- ---------------------------------------------------------------------------
alter table public.businesses
  add column birthday_enabled boolean not null default false,
  add column birthday_text text not null default '' check (char_length(birthday_text) <= 120),
  add column birthday_valid_days smallint not null default 7
    check (birthday_valid_days between 1 and 60),
  add constraint businesses_birthday_text_required
    check (not birthday_enabled or btrim(birthday_text) <> '');

-- Owners keep what they had: the benefit of their active program, else the latest edited one.
update public.businesses b
set birthday_enabled = true,
    birthday_text = p.birthday_text,
    birthday_valid_days = p.birthday_valid_days
from (
  select distinct on (business_id) business_id, birthday_text, birthday_valid_days
  from public.programs
  where birthday_enabled and btrim(birthday_text) <> ''
  order by business_id, (status = 'active') desc, updated_at desc
) p
where p.business_id = b.id;

alter table public.programs
  drop column birthday_enabled,
  drop column birthday_text,
  drop column birthday_valid_days;

grant update (birthday_enabled, birthday_text, birthday_valid_days)
  on public.businesses to authenticated;

-- Fase 4: tags, erasure on request and the aggregations behind Resumen and Analíticas.
-- CLAUDE.md §2.7 (tags, erasure), §7 (panel sections), §6.2 (RLS on every table).

-- ---------------------------------------------------------------------------
-- Tags (CLAUDE.md §2.7): the owner names them and puts them on customers.
-- ---------------------------------------------------------------------------
alter table public.customers
  add constraint customers_id_business_key unique (id, business_id);

create table public.tags (
  id uuid primary key,
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 30 and name = btrim(name)),
  created_at timestamptz not null default now(),
  unique (id, business_id)
);
-- One tag per name in a business, whatever the case.
create unique index tags_business_name_key on public.tags (business_id, lower(name));

create table public.customer_tags (
  customer_id uuid not null,
  tag_id uuid not null,
  business_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (customer_id, tag_id),
  foreign key (customer_id, business_id) references public.customers (id, business_id)
    on delete cascade,
  foreign key (tag_id, business_id) references public.tags (id, business_id) on delete cascade
);
create index customer_tags_tag_id_idx on public.customer_tags (tag_id);
create index customer_tags_business_id_idx on public.customer_tags (business_id);

revoke all on public.tags, public.customer_tags from anon, authenticated;
alter table public.tags enable row level security;
alter table public.customer_tags enable row level security;

grant select, insert, delete on public.tags, public.customer_tags to authenticated;
grant update (name) on public.tags to authenticated;

create policy tags_select on public.tags
  for select to authenticated using ((select private.is_member(business_id)));
create policy tags_insert on public.tags
  for insert to authenticated with check ((select private.is_member(business_id)));
create policy tags_update on public.tags
  for update to authenticated
  using ((select private.is_member(business_id)))
  with check ((select private.is_member(business_id)));
create policy tags_delete on public.tags
  for delete to authenticated using ((select private.is_member(business_id)));

create policy customer_tags_select on public.customer_tags
  for select to authenticated using ((select private.is_member(business_id)));
create policy customer_tags_insert on public.customer_tags
  for insert to authenticated with check ((select private.is_member(business_id)));
create policy customer_tags_delete on public.customer_tags
  for delete to authenticated using ((select private.is_member(business_id)));

-- ---------------------------------------------------------------------------
-- Erasure on request (CLAUDE.md §2.7, §6.9). The owner may only erase: blank every personal
-- field at once (the table's check enforces it) and stamp erased_at. Editing a customer's data
-- or undoing an erasure stays impossible. Stamps, redemptions and the row itself remain, so
-- the totals do not move.
-- ---------------------------------------------------------------------------
create function private.customers_only_erasure()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.erased_at is not null or new.erased_at is null
     or new.id <> old.id or new.business_id <> old.business_id
     or new.branch_id <> old.branch_id
     or new.privacy_accepted_at <> old.privacy_accepted_at
     or new.created_at <> old.created_at then
    raise exception 'customers can only be erased' using errcode = '42501';
  end if;
  new.erased_at := now();
  return new;
end;
$$;
revoke all on function private.customers_only_erasure() from public;

create trigger customers_only_erasure
  before update on public.customers
  for each row
  when (current_user = 'authenticated')
  execute function private.customers_only_erasure();

grant update (first_name, last_name, email, birth_date, marketing_consent_at,
  marketing_text_version, erased_at) on public.customers to authenticated;
create policy customers_update on public.customers
  for update to authenticated
  using ((select private.is_member(business_id)))
  with check ((select private.is_member(business_id)));

-- ---------------------------------------------------------------------------
-- Aggregations (FASES.md Fase 4: in Postgres, not in memory). security invoker: they run with
-- the caller's rights, so RLS keeps each business to its own rows. Periods are [from, to).
-- p_branch_id null means every branch of the business.
-- ---------------------------------------------------------------------------

-- Resumen (CLAUDE.md §7.1). Totals count erased customers too: an erasure keeps statistics.
create function public.insights_summary(
  p_from timestamptz,
  p_to timestamptz,
  p_branch_id uuid default null
)
returns table (
  customers_total bigint,
  customers_new bigint,
  cards_apple bigint,
  cards_google bigint,
  stamps_given bigint,
  manual_adjustments bigint,
  rewards_redeemed bigint,
  active_cards_30d bigint,
  stamped_cards bigint,
  returning_cards bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with scans as (
    select e.card_id, e.created_at
    from public.stamp_events e
    join public.cards k on k.id = e.card_id
    where e.kind = 'scan' and (p_branch_id is null or k.branch_id = p_branch_id)
  ),
  period_scans as (
    select card_id, count(*) as visits
    from scans
    where created_at >= p_from and created_at < p_to
    group by card_id
  )
  select
    (select count(*) from public.customers c
      where c.created_at < p_to and (p_branch_id is null or c.branch_id = p_branch_id)),
    (select count(*) from public.customers c
      where c.created_at >= p_from and c.created_at < p_to
        and (p_branch_id is null or c.branch_id = p_branch_id)),
    (select count(*) from public.cards k
      where k.platform = 'apple' and k.status <> 'voided' and k.wallet_removed_at is null
        and (p_branch_id is null or k.branch_id = p_branch_id)),
    (select count(*) from public.cards k
      where k.platform = 'google' and k.status <> 'voided'
        and (p_branch_id is null or k.branch_id = p_branch_id)),
    (select coalesce(sum(visits), 0)::bigint from period_scans),
    (select count(*) from public.stamp_events e join public.cards k on k.id = e.card_id
      where e.kind = 'manual' and e.created_at >= p_from and e.created_at < p_to
        and (p_branch_id is null or k.branch_id = p_branch_id)),
    (select count(*) from public.redemptions r join public.cards k on k.id = r.card_id
      where r.created_at >= p_from and r.created_at < p_to
        and (p_branch_id is null or k.branch_id = p_branch_id)),
    (select count(distinct card_id) from scans
      where created_at >= p_to - interval '30 days' and created_at < p_to),
    (select count(*) from period_scans),
    (select count(*) from period_scans where visits >= 2)
$$;

-- Evolution per day or week, in the given time zone (CLAUDE.md §7.3). Empty buckets included.
create function public.insights_series(
  p_from timestamptz,
  p_to timestamptz,
  p_bucket text,
  p_time_zone text,
  p_branch_id uuid default null
)
returns table (bucket date, signups bigint, stamps bigint, redemptions bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with buckets as (
    select generate_series(
      date_trunc(p_bucket, p_from at time zone p_time_zone),
      date_trunc(p_bucket, (p_to - interval '1 microsecond') at time zone p_time_zone),
      ('1 ' || p_bucket)::interval
    ) as starts
    where p_bucket in ('day', 'week') and p_from < p_to
  ),
  signups as (
    select date_trunc(p_bucket, c.created_at at time zone p_time_zone) as starts, count(*) as n
    from public.customers c
    where c.created_at >= p_from and c.created_at < p_to
      and (p_branch_id is null or c.branch_id = p_branch_id)
    group by 1
  ),
  scans as (
    select date_trunc(p_bucket, e.created_at at time zone p_time_zone) as starts, count(*) as n
    from public.stamp_events e join public.cards k on k.id = e.card_id
    where e.kind = 'scan' and e.created_at >= p_from and e.created_at < p_to
      and (p_branch_id is null or k.branch_id = p_branch_id)
    group by 1
  ),
  redeemed as (
    select date_trunc(p_bucket, r.created_at at time zone p_time_zone) as starts, count(*) as n
    from public.redemptions r join public.cards k on k.id = r.card_id
    where r.created_at >= p_from and r.created_at < p_to
      and (p_branch_id is null or k.branch_id = p_branch_id)
    group by 1
  )
  select b.starts::date,
    coalesce(s.n, 0)::bigint, coalesce(t.n, 0)::bigint, coalesce(r.n, 0)::bigint
  from buckets b
  left join signups s on s.starts = b.starts
  left join scans t on t.starts = b.starts
  left join redeemed r on r.starts = b.starts
  order by b.starts
$$;

-- Stamps by weekday (ISO: 1 = Monday) and hour, in the given time zone. Only non-empty cells.
create function public.insights_heatmap(
  p_from timestamptz,
  p_to timestamptz,
  p_time_zone text,
  p_branch_id uuid default null
)
returns table (weekday int, hour int, stamps bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select extract(isodow from e.created_at at time zone p_time_zone)::int,
    extract(hour from e.created_at at time zone p_time_zone)::int,
    count(*)
  from public.stamp_events e join public.cards k on k.id = e.card_id
  where e.kind = 'scan' and e.created_at >= p_from and e.created_at < p_to
    and (p_branch_id is null or k.branch_id = p_branch_id)
  group by 1, 2
  order by 1, 2
$$;

-- Branch comparison for the period.
create function public.insights_branches(p_from timestamptz, p_to timestamptz)
returns table (branch_id uuid, name text, signups bigint, stamps bigint, redemptions bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select b.id, b.name,
    (select count(*) from public.customers c
      where c.branch_id = b.id and c.created_at >= p_from and c.created_at < p_to),
    (select count(*) from public.stamp_events e join public.cards k on k.id = e.card_id
      where k.branch_id = b.id and e.kind = 'scan'
        and e.created_at >= p_from and e.created_at < p_to),
    (select count(*) from public.redemptions r join public.cards k on k.id = r.card_id
      where k.branch_id = b.id and r.created_at >= p_from and r.created_at < p_to)
  from public.branches b
  order by b.name
$$;

revoke all on function public.insights_summary(timestamptz, timestamptz, uuid),
  public.insights_series(timestamptz, timestamptz, text, text, uuid),
  public.insights_heatmap(timestamptz, timestamptz, text, uuid),
  public.insights_branches(timestamptz, timestamptz)
  from public, anon;
grant execute on function public.insights_summary(timestamptz, timestamptz, uuid),
  public.insights_series(timestamptz, timestamptz, text, text, uuid),
  public.insights_heatmap(timestamptz, timestamptz, text, uuid),
  public.insights_branches(timestamptz, timestamptz)
  to authenticated;

-- Indexes the aggregations filter on.
create index customers_branch_created_idx on public.customers (branch_id, created_at);

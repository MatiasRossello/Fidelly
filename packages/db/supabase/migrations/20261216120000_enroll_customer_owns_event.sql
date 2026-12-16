-- enroll_customer builds the CardIssued event itself (code review, Fase 2): an anonymous caller
-- no longer chooses the outbox payload nor the timestamps. Same rules, two parameters fewer.
drop function public.enroll_customer(
  uuid, uuid, uuid, text, text, text, date, text, text, uuid, text, public.wallet_platform, uuid,
  jsonb, timestamptz
);

create function public.enroll_customer(
  p_branch_id uuid,
  p_program_id uuid,
  p_customer_id uuid,
  p_first_name text,
  p_last_name text,
  p_email text,
  p_birth_date date,
  p_privacy_text_version text,
  p_marketing_text_version text,
  p_card_id uuid,
  p_public_token text,
  p_platform public.wallet_platform,
  p_event_id uuid
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_branch_id uuid;
  v_business_id uuid;
  v_inserted uuid;
  v_now timestamptz := now();
begin
  select br.id, br.business_id into v_branch_id, v_business_id
  from public.branches br
  join public.businesses bu on bu.id = br.business_id
  join public.programs p on p.branch_id = br.id and p.status = 'active'
  where br.id = p_branch_id
    and br.deleted_at is null
    and bu.status = 'active'
    and p.id = p_program_id;
  if v_branch_id is null then
    -- The program stopped being active (or the branch went away) since the page loaded.
    raise exception 'no active program' using errcode = 'FL002';
  end if;

  insert into public.customers (
    id, business_id, branch_id, first_name, last_name, email, birth_date,
    privacy_accepted_at, privacy_text_version, marketing_consent_at, marketing_text_version,
    created_at, updated_at
  )
  values (
    p_customer_id, v_business_id, v_branch_id, p_first_name, p_last_name, p_email, p_birth_date,
    v_now, p_privacy_text_version,
    case when p_marketing_text_version is not null then v_now end,
    p_marketing_text_version, v_now, v_now
  )
  on conflict (branch_id, email) where email is not null do nothing
  returning id into v_inserted;
  if v_inserted is null then
    return 'existing';
  end if;

  insert into public.cards (
    id, business_id, branch_id, program_id, customer_id, public_token, platform,
    created_at, updated_at
  )
  values (
    p_card_id, v_business_id, v_branch_id, p_program_id, p_customer_id, p_public_token,
    p_platform, v_now, v_now
  );

  -- The event describes exactly the card just written (shape of CardIssued in packages/domain).
  insert into public.outbox_events (id, business_id, type, payload, occurred_at)
  values (
    p_event_id, v_business_id, 'CardIssued',
    jsonb_build_object(
      'cardId', p_card_id,
      'programId', p_program_id,
      'branchId', v_branch_id,
      'platform', p_platform
    ),
    v_now
  );

  return 'issued';
end;
$$;

revoke all on function public.enroll_customer(
  uuid, uuid, uuid, text, text, text, date, text, text, uuid, text, public.wallet_platform, uuid
) from public;
grant execute on function public.enroll_customer(
  uuid, uuid, uuid, text, text, text, date, text, text, uuid, text, public.wallet_platform, uuid
) to anon;

import "server-only";
import {
  branchIdSchema,
  businessIdSchema,
  type BirthdayBranch,
  type BirthdayGrant,
  type BirthdayRepository,
} from "@fidelly/domain";
import { sql } from "drizzle-orm";
import type { Transaction } from "../client";

/**
 * Birthday benefits (CLAUDE.md §2.4), written by the job as service_role. The benefit and its
 * outbox event are inserted in one statement; `unique (card_id, year)` makes reruns harmless.
 * The expiry mirrors benefitExpiry in the domain: the business's valid days, as 24-hour days.
 * The benefit is the business's (ADR 0011), the same for every card of every program.
 */
export class DrizzleBirthdayRepository implements BirthdayRepository {
  constructor(private readonly tx: Transaction) {}

  async branchesWithBirthdays(): Promise<readonly BirthdayBranch[]> {
    const rows = await this.tx.execute(sql`
      select distinct b.id as branch_id, b.business_id, b.timezone
      from public.branches b
      join public.businesses biz on biz.id = b.business_id
        and biz.status = 'active' and biz.birthday_enabled
      where b.deleted_at is null`);
    return rows.map((row) => ({
      branchId: branchIdSchema.parse(row.branch_id),
      businessId: businessIdSchema.parse(row.business_id),
      timeZone: String(row.timezone),
    }));
  }

  async grant(request: BirthdayGrant): Promise<number> {
    if (request.birthdays.length === 0) return 0;
    const grantedAt = request.grantedAt.toISOString();
    const [row] = await this.tx.execute(sql`
      with granted as (
        insert into public.birthday_benefits
          (business_id, card_id, program_id, year, benefit_text, granted_at, expires_at)
        select c.business_id, c.id, c.program_id, ${request.year}, biz.birthday_text,
          ${grantedAt}::timestamptz,
          ${grantedAt}::timestamptz + make_interval(hours => 24 * biz.birthday_valid_days)
        from public.cards c
        join public.businesses biz on biz.id = c.business_id
        join public.customers cu on cu.id = c.customer_id
        where c.business_id = ${request.businessId}::uuid
          and c.branch_id = ${request.branchId}::uuid
          and c.status <> 'voided'
          and biz.birthday_enabled
          and btrim(biz.birthday_text) <> ''
          and cu.birth_date is not null
          and to_char(cu.birth_date, 'MM-DD') in ${[...request.birthdays]}
        on conflict (card_id, year) do nothing
        returning card_id, business_id, expires_at
      ), events as (
        insert into public.outbox_events (id, business_id, type, payload, occurred_at)
        select gen_random_uuid(), g.business_id, 'BirthdayBenefitGranted',
          jsonb_build_object(
            'cardId', g.card_id,
            'platform', c.platform,
            'expiresAt', to_char(g.expires_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
          ),
          ${grantedAt}::timestamptz
        from granted g join public.cards c on c.id = g.card_id
        returning 1
      )
      select count(*)::int as granted from events`);
    return Number(row?.granted ?? 0);
  }
}

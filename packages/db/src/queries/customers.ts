import "server-only";
import { CUSTOMERS_EXPORT_MAX, CUSTOMERS_PAGE_SIZE, type CustomerFilters } from "@fidelly/domain";
import { and, asc, desc, eq, gt, ilike, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import type { Transaction } from "../client";
import {
  birthdayBenefits,
  branches,
  cards,
  customers,
  customerTags,
  programs,
  stampEvents,
  tags,
} from "../schema";

/** Escapes LIKE wildcards so a search for "50%" means those characters. */
function likePattern(search: string): string {
  return `%${search.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_")}%`;
}

export interface CustomerListItem {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
  readonly branchName: string;
  readonly createdAt: Date;
  readonly marketingConsent: boolean;
  readonly tags: readonly string[];
  readonly card: {
    readonly stamps: number;
    readonly stampsRequired: number;
    readonly status: "in_progress" | "reward_available" | "voided";
    readonly platform: "apple" | "google" | null;
  } | null;
}

export interface CustomerPage {
  readonly rows: CustomerListItem[];
  readonly total: number;
}

/** Erased customers are left out: they have no data to show (CLAUDE.md §2.7). */
function customerConditions(filters: CustomerFilters) {
  const pattern = likePattern(filters.q);
  return and(
    isNull(customers.erasedAt),
    filters.q === ""
      ? undefined
      : or(
          ilike(customers.firstName, pattern),
          ilike(customers.lastName, pattern),
          ilike(customers.email, pattern),
          ilike(sql`${customers.firstName} || ' ' || ${customers.lastName}`, pattern),
        ),
    filters.branch === undefined ? undefined : eq(customers.branchId, filters.branch),
    filters.tag === undefined
      ? undefined
      : sql`exists (select 1 from ${customerTags} where ${customerTags.customerId} = ${customers.id} and ${customerTags.tagId} = ${filters.tag})`,
    filters.card === "any"
      ? undefined
      : filters.card === "none"
        ? isNull(cards.id)
        : eq(cards.status, filters.card),
    filters.consent === "any"
      ? undefined
      : filters.consent === "yes"
        ? isNotNull(customers.marketingConsentAt)
        : isNull(customers.marketingConsentAt),
  );
}

const ORDER = {
  newest: [desc(customers.createdAt), asc(customers.id)],
  oldest: [asc(customers.createdAt), asc(customers.id)],
  name: [asc(customers.lastName), asc(customers.firstName), asc(customers.id)],
  stamps: [sql`${cards.stamps} desc nulls last`, desc(customers.createdAt), asc(customers.id)],
} as const;

async function customerRows(
  tx: Transaction,
  filters: CustomerFilters,
  window: { readonly limit: number; readonly offset: number },
): Promise<CustomerListItem[]> {
  const rows = await tx
    .select({
      customer: customers,
      branchName: branches.name,
      card: cards,
      stampsRequired: programs.stampsRequired,
      tags: sql<
        string[]
      >`coalesce((select array_agg(${tags.name} order by ${tags.name}) from ${customerTags} join ${tags} on ${tags.id} = ${customerTags.tagId} where ${customerTags.customerId} = ${customers.id}), '{}')`,
    })
    .from(customers)
    .innerJoin(branches, eq(branches.id, customers.branchId))
    .leftJoin(cards, and(eq(cards.customerId, customers.id), ne(cards.status, "voided")))
    .leftJoin(programs, eq(programs.id, cards.programId))
    .where(customerConditions(filters))
    .orderBy(...ORDER[filters.sort])
    .limit(window.limit)
    .offset(window.offset);
  return rows.map((row) => ({
    id: row.customer.id,
    firstName: row.customer.firstName ?? "",
    lastName: row.customer.lastName ?? "",
    email: row.customer.email ?? "",
    branchName: row.branchName,
    createdAt: row.customer.createdAt,
    marketingConsent: row.customer.marketingConsentAt !== null,
    tags: row.tags,
    card:
      row.card === null
        ? null
        : {
            stamps: row.card.stamps,
            stampsRequired: row.stampsRequired ?? 0,
            status: row.card.status,
            platform: row.card.platform,
          },
  }));
}

/**
 * One page of the owner's customers (RLS) with the filters, order and pagination of the table
 * (CLAUDE.md §7, Clientes), done in the database.
 */
export async function listCustomers(
  tx: Transaction,
  filters: CustomerFilters,
): Promise<CustomerPage> {
  const [count] = await tx
    .select({ total: sql<number>`count(*)::int` })
    .from(customers)
    .leftJoin(cards, and(eq(cards.customerId, customers.id), ne(cards.status, "voided")))
    .where(customerConditions(filters));
  const rows = await customerRows(tx, filters, {
    limit: CUSTOMERS_PAGE_SIZE,
    offset: (filters.page - 1) * CUSTOMERS_PAGE_SIZE,
  });
  return { rows, total: count?.total ?? 0 };
}

/** Every row matching the filters, for the CSV export (capped at CUSTOMERS_EXPORT_MAX). */
export function exportCustomers(
  tx: Transaction,
  filters: CustomerFilters,
): Promise<CustomerListItem[]> {
  return customerRows(tx, filters, { limit: CUSTOMERS_EXPORT_MAX, offset: 0 });
}

export interface CustomerProfile {
  readonly id: string;
  readonly businessId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
  readonly birthDate: string | null;
  readonly marketingConsentAt: Date | null;
  readonly marketingTextVersion: string | null;
  readonly privacyAcceptedAt: Date;
  readonly privacyTextVersion: string;
  readonly createdAt: Date;
  readonly tags: readonly { readonly id: string; readonly name: string }[];
  readonly branch: { readonly id: string; readonly name: string; readonly timezone: string };
  readonly card: {
    readonly id: string;
    readonly stamps: number;
    readonly cycle: number;
    readonly status: "in_progress" | "reward_available" | "voided";
    readonly platform: "apple" | "google" | null;
    readonly walletRemovedAt: Date | null;
    readonly programName: string;
    readonly stampsRequired: number;
    readonly rewardDescription: string;
    /** Unused, unexpired birthday benefit (CLAUDE.md §2.4). */
    readonly birthdayBenefit: { readonly text: string; readonly expiresAt: Date } | null;
  } | null;
  readonly history: readonly {
    readonly id: string;
    readonly kind: "scan" | "manual" | "redeem";
    readonly delta: number;
    readonly cycle: number;
    readonly reason: string | null;
    readonly createdAt: Date;
  }[];
}

const HISTORY_LIMIT = 100;

/** One customer of the owner's business with the card and its latest history; null otherwise. */
export async function customerProfile(
  tx: Transaction,
  customerId: string,
): Promise<CustomerProfile | null> {
  const [row] = await tx
    .select({ customer: customers, branch: branches })
    .from(customers)
    .innerJoin(branches, eq(branches.id, customers.branchId))
    .where(and(eq(customers.id, customerId), isNull(customers.erasedAt)));
  if (row === undefined) return null;

  // The card in progress, or the last one if every card was voided.
  const [current] = await tx
    .select({ card: cards, program: programs })
    .from(cards)
    .innerJoin(programs, eq(programs.id, cards.programId))
    .where(eq(cards.customerId, customerId))
    .orderBy(sql`${cards.status} = 'voided'`, desc(cards.createdAt))
    .limit(1);
  const history =
    current === undefined
      ? []
      : await tx
          .select({
            id: stampEvents.id,
            kind: stampEvents.kind,
            delta: stampEvents.delta,
            cycle: stampEvents.cycle,
            reason: stampEvents.reason,
            createdAt: stampEvents.createdAt,
          })
          .from(stampEvents)
          .where(eq(stampEvents.cardId, current.card.id))
          .orderBy(desc(stampEvents.createdAt))
          .limit(HISTORY_LIMIT);

  const [benefit] =
    current === undefined
      ? []
      : await tx
          .select({ text: birthdayBenefits.benefitText, expiresAt: birthdayBenefits.expiresAt })
          .from(birthdayBenefits)
          .where(
            and(
              eq(birthdayBenefits.cardId, current.card.id),
              isNull(birthdayBenefits.redeemedAt),
              gt(birthdayBenefits.expiresAt, sql`now()`),
            ),
          )
          .orderBy(desc(birthdayBenefits.grantedAt))
          .limit(1);

  const customerTagRows = await tx
    .select({ id: tags.id, name: tags.name })
    .from(customerTags)
    .innerJoin(tags, eq(tags.id, customerTags.tagId))
    .where(eq(customerTags.customerId, customerId))
    .orderBy(asc(tags.name));

  const { customer, branch } = row;
  return {
    id: customer.id,
    businessId: customer.businessId,
    firstName: customer.firstName ?? "",
    lastName: customer.lastName ?? "",
    email: customer.email ?? "",
    birthDate: customer.birthDate,
    marketingConsentAt: customer.marketingConsentAt,
    marketingTextVersion: customer.marketingTextVersion,
    privacyAcceptedAt: customer.privacyAcceptedAt,
    privacyTextVersion: customer.privacyTextVersion,
    createdAt: customer.createdAt,
    tags: customerTagRows,
    branch: { id: branch.id, name: branch.name, timezone: branch.timezone },
    card:
      current === undefined
        ? null
        : {
            id: current.card.id,
            stamps: current.card.stamps,
            cycle: current.card.cycle,
            status: current.card.status,
            platform: current.card.platform,
            walletRemovedAt: current.card.walletRemovedAt,
            programName: current.program.name,
            stampsRequired: current.program.stampsRequired,
            rewardDescription: current.program.rewardDescription,
            birthdayBenefit: benefit ?? null,
          },
    history,
  };
}

/**
 * Everything kept about one customer, for a request under Ley 25.326 (CLAUDE.md §6.9): personal
 * data, consents, tags, every card and its full history. Null for an unknown or erased customer.
 */
export async function customerDataExport(tx: Transaction, customerId: string) {
  const profile = await customerProfile(tx, customerId);
  if (profile === null) return null;
  const cardRows = await tx
    .select({ card: cards, programName: programs.name })
    .from(cards)
    .innerJoin(programs, eq(programs.id, cards.programId))
    .where(eq(cards.customerId, customerId))
    .orderBy(asc(cards.createdAt));
  const events = await tx
    .select({
      cardId: stampEvents.cardId,
      kind: stampEvents.kind,
      delta: stampEvents.delta,
      cycle: stampEvents.cycle,
      reason: stampEvents.reason,
      createdAt: stampEvents.createdAt,
    })
    .from(stampEvents)
    .innerJoin(cards, eq(cards.id, stampEvents.cardId))
    .where(eq(cards.customerId, customerId))
    .orderBy(asc(stampEvents.createdAt));
  return {
    customer: {
      firstName: profile.firstName,
      lastName: profile.lastName,
      email: profile.email,
      birthDate: profile.birthDate,
      createdAt: profile.createdAt.toISOString(),
      branch: profile.branch.name,
      privacyAcceptedAt: profile.privacyAcceptedAt.toISOString(),
      privacyTextVersion: profile.privacyTextVersion,
      marketingConsentAt: profile.marketingConsentAt?.toISOString() ?? null,
      marketingTextVersion: profile.marketingTextVersion,
      tags: profile.tags.map((tag) => tag.name),
    },
    cards: cardRows.map(({ card, programName }) => ({
      program: programName,
      stamps: card.stamps,
      cycle: card.cycle,
      status: card.status,
      wallet: card.platform,
      createdAt: card.createdAt.toISOString(),
      history: events
        .filter((event) => event.cardId === card.id)
        .map((event) => ({
          kind: event.kind,
          delta: event.delta,
          cycle: event.cycle,
          reason: event.reason,
          at: event.createdAt.toISOString(),
        })),
    })),
  };
}
export type CustomerDataExport = NonNullable<Awaited<ReturnType<typeof customerDataExport>>>;

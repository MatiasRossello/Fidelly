import "server-only";
import { and, desc, eq, ilike, isNull, ne, or, sql } from "drizzle-orm";
import type { Transaction } from "../client";
import { branches, cards, customers, programs, stampEvents } from "../schema";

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
  readonly card: {
    readonly stamps: number;
    readonly stampsRequired: number;
    readonly status: "in_progress" | "reward_available" | "voided";
    readonly platform: "apple" | "google" | null;
  } | null;
}

/**
 * The newest customers of the owner's business (RLS), optionally matching a name or email.
 * Erased customers are left out: they have no data to show (CLAUDE.md §2.7).
 */
export async function listCustomers(
  tx: Transaction,
  options: { readonly search: string; readonly limit: number },
): Promise<CustomerListItem[]> {
  const search = options.search.trim();
  const pattern = likePattern(search);
  const rows = await tx
    .select({
      customer: customers,
      branchName: branches.name,
      card: cards,
      stampsRequired: programs.stampsRequired,
    })
    .from(customers)
    .innerJoin(branches, eq(branches.id, customers.branchId))
    .leftJoin(cards, and(eq(cards.customerId, customers.id), ne(cards.status, "voided")))
    .leftJoin(programs, eq(programs.id, cards.programId))
    .where(
      and(
        isNull(customers.erasedAt),
        search === ""
          ? undefined
          : or(
              ilike(customers.firstName, pattern),
              ilike(customers.lastName, pattern),
              ilike(customers.email, pattern),
              ilike(sql`${customers.firstName} || ' ' || ${customers.lastName}`, pattern),
            ),
      ),
    )
    .orderBy(desc(customers.createdAt))
    .limit(options.limit);
  return rows.map((row) => ({
    id: row.customer.id,
    firstName: row.customer.firstName ?? "",
    lastName: row.customer.lastName ?? "",
    email: row.customer.email ?? "",
    branchName: row.branchName,
    createdAt: row.customer.createdAt,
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

export interface CustomerProfile {
  readonly id: string;
  readonly businessId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
  readonly birthDate: string | null;
  readonly marketingConsentAt: Date | null;
  readonly createdAt: Date;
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

  const { customer, branch } = row;
  return {
    id: customer.id,
    businessId: customer.businessId,
    firstName: customer.firstName ?? "",
    lastName: customer.lastName ?? "",
    email: customer.email ?? "",
    birthDate: customer.birthDate,
    marketingConsentAt: customer.marketingConsentAt,
    createdAt: customer.createdAt,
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
          },
    history,
  };
}

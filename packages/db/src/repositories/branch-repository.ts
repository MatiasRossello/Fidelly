import "server-only";
import {
  branchDetailsSchema,
  branchIdSchema,
  businessIdSchema,
  minutesOf,
  WEEKDAYS,
  type Branch,
  type BranchId,
  type BranchRepository,
  type BusinessId,
  type WeeklyHours,
} from "@fidelly/domain";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { Transaction } from "../client";
import { branches, branchHours } from "../schema";

type BranchRow = typeof branches.$inferSelect;
type HoursRow = typeof branchHours.$inferSelect;

function timeOf(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return `${String(hours).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function hoursOf(rows: readonly HoursRow[]): WeeklyHours {
  const week: { opens: string; closes: string }[][] = Array.from({ length: WEEKDAYS }, () => []);
  for (const row of [...rows].sort((a, b) => a.opensMinute - b.opensMinute)) {
    week[row.weekday - 1]?.push({
      opens: timeOf(row.opensMinute),
      closes: timeOf(row.closesMinute),
    });
  }
  return week;
}

function toBranch(row: BranchRow, hours: readonly HoursRow[]): Branch {
  const details = branchDetailsSchema.parse({
    name: row.name,
    address: {
      street: row.street,
      number: row.streetNumber,
      city: row.city,
      province: row.province,
      postalCode: row.postalCode,
      country: row.country,
    },
    timezone: row.timezone,
    phone: row.phone ?? "",
    hours: hoursOf(hours),
  });
  const located =
    row.latitude !== null && row.longitude !== null && row.locationConfirmedAt !== null;
  return {
    ...details,
    id: branchIdSchema.parse(row.id),
    businessId: businessIdSchema.parse(row.businessId),
    location: located
      ? {
          latitude: row.latitude ?? 0,
          longitude: row.longitude ?? 0,
          confirmedAt: row.locationConfirmedAt ?? new Date(0),
        }
      : null,
    createdAt: row.createdAt,
  };
}

function rowOf(branch: Branch) {
  return {
    name: branch.name,
    street: branch.address.street,
    streetNumber: branch.address.number,
    city: branch.address.city,
    province: branch.address.province,
    postalCode: branch.address.postalCode,
    country: branch.address.country,
    latitude: branch.location?.latitude ?? null,
    longitude: branch.location?.longitude ?? null,
    locationConfirmedAt: branch.location?.confirmedAt ?? null,
    timezone: branch.timezone,
    phone: branch.phone,
  };
}

function hoursRowsOf(branch: Branch): HoursRow[] {
  return branch.hours.flatMap((day, index) =>
    day.map((range) => ({
      branchId: branch.id,
      businessId: branch.businessId,
      weekday: index + 1,
      opensMinute: minutesOf(range.opens),
      closesMinute: minutesOf(range.closes),
    })),
  );
}

/** BranchRepository over a transaction opened with `withRls`. */
export class DrizzleBranchRepository implements BranchRepository {
  constructor(private readonly tx: Transaction) {}

  async listByBusiness(businessId: BusinessId): Promise<Branch[]> {
    const rows = await this.tx
      .select()
      .from(branches)
      .where(and(eq(branches.businessId, businessId), isNull(branches.deletedAt)))
      .orderBy(asc(branches.createdAt), asc(branches.id));
    return this.withHours(rows);
  }

  async findById(id: BranchId): Promise<Branch | null> {
    const rows = await this.tx
      .select()
      .from(branches)
      .where(and(eq(branches.id, id), isNull(branches.deletedAt)))
      .limit(1);
    const [branch] = await this.withHours(rows);
    return branch ?? null;
  }

  async create(branch: Branch): Promise<void> {
    await this.tx.insert(branches).values({
      ...rowOf(branch),
      id: branch.id,
      businessId: branch.businessId,
      createdAt: branch.createdAt,
    });
    await this.insertHours(branch);
  }

  async update(branch: Branch): Promise<void> {
    const updated = await this.tx
      .update(branches)
      .set(rowOf(branch))
      .where(and(eq(branches.id, branch.id), isNull(branches.deletedAt)))
      .returning({ id: branches.id });
    if (updated.length !== 1) throw new Error("branch not visible to the current user");
    await this.tx.delete(branchHours).where(eq(branchHours.branchId, branch.id));
    await this.insertHours(branch);
  }

  async archive(id: BranchId, at: Date): Promise<void> {
    const updated = await this.tx
      .update(branches)
      .set({ deletedAt: at })
      .where(and(eq(branches.id, id), isNull(branches.deletedAt)))
      .returning({ id: branches.id });
    if (updated.length !== 1) throw new Error("branch not visible to the current user");
  }

  private async insertHours(branch: Branch): Promise<void> {
    const rows = hoursRowsOf(branch);
    if (rows.length > 0) await this.tx.insert(branchHours).values(rows);
  }

  private async withHours(rows: readonly BranchRow[]): Promise<Branch[]> {
    if (rows.length === 0) return [];
    const hours = await this.tx
      .select()
      .from(branchHours)
      .where(
        inArray(
          branchHours.branchId,
          rows.map((row) => row.id),
        ),
      );
    return rows.map((row) =>
      toBranch(
        row,
        hours.filter((h) => h.branchId === row.id),
      ),
    );
  }
}

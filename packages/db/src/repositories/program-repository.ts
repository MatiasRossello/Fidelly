import "server-only";
import {
  branchIdSchema,
  businessIdSchema,
  domainError,
  err,
  ok,
  programDetailsSchema,
  programIdSchema,
  type BranchId,
  type BusinessId,
  type Program,
  type ProgramDesignChanged,
  type ProgramId,
  type ProgramRepository,
  type ProgramUsage,
  type Result,
  type SaveProgramError,
} from "@fidelly/domain";
import { and, desc, eq, ne } from "drizzle-orm";
import type { Transaction } from "../client";
import { postgresErrorCode, UNIQUE_VIOLATION } from "../postgres-errors";
import { cards, outboxEvents, programs } from "../schema";

type ProgramRow = typeof programs.$inferSelect;

export function toProgram(row: ProgramRow): Program {
  const details = programDetailsSchema.parse({
    name: row.name,
    stampsRequired: row.stampsRequired,
    rewardDescription: row.rewardDescription,
    design: {
      backgroundColor: row.backgroundColor,
      foregroundColor: row.foregroundColor,
      labelColor: row.labelColor,
      stampIcon: row.stampIcon,
      gradient:
        row.gradientFrom && row.gradientTo ? { from: row.gradientFrom, to: row.gradientTo } : null,
    },
    proximity: { enabled: row.proximityEnabled, text: row.proximityText },
    milestones: row.milestones,
    minMinutesBetweenStamps: row.minMinutesBetweenStamps,
    terms: row.terms,
  });
  return {
    ...details,
    id: programIdSchema.parse(row.id),
    businessId: businessIdSchema.parse(row.businessId),
    branchId: branchIdSchema.parse(row.branchId),
    status: row.status,
    images: { logoPath: row.logoPath, coverPath: row.coverPath },
    createdAt: row.createdAt,
    activatedAt: row.activatedAt,
    archivedAt: row.archivedAt,
  };
}

function rowOf(program: Program) {
  return {
    status: program.status,
    name: program.name,
    stampsRequired: program.stampsRequired,
    rewardDescription: program.rewardDescription,
    backgroundColor: program.design.backgroundColor,
    foregroundColor: program.design.foregroundColor,
    labelColor: program.design.labelColor,
    stampIcon: program.design.stampIcon,
    gradientFrom: program.design.gradient?.from ?? null,
    gradientTo: program.design.gradient?.to ?? null,
    logoPath: program.images.logoPath,
    coverPath: program.images.coverPath,
    proximityEnabled: program.proximity.enabled,
    proximityText: program.proximity.text,
    milestones: program.milestones,
    minMinutesBetweenStamps: program.minMinutesBetweenStamps,
    terms: program.terms,
    activatedAt: program.activatedAt,
    archivedAt: program.archivedAt,
  };
}

/** ProgramRepository over a transaction opened with `withRls`. */
export class DrizzleProgramRepository implements ProgramRepository {
  constructor(private readonly tx: Transaction) {}

  async listByBusiness(businessId: BusinessId): Promise<Program[]> {
    const rows = await this.tx
      .select()
      .from(programs)
      .where(eq(programs.businessId, businessId))
      .orderBy(desc(programs.createdAt), desc(programs.id));
    return rows.map(toProgram);
  }

  async findById(id: ProgramId): Promise<Program | null> {
    const [row] = await this.tx.select().from(programs).where(eq(programs.id, id)).limit(1);
    return row ? toProgram(row) : null;
  }

  async findActiveByBranch(branchId: BranchId): Promise<Program | null> {
    const [row] = await this.tx
      .select()
      .from(programs)
      .where(and(eq(programs.branchId, branchId), eq(programs.status, "active")))
      .limit(1);
    return row ? toProgram(row) : null;
  }

  async create(program: Program): Promise<void> {
    await this.tx.insert(programs).values({
      ...rowOf(program),
      id: program.id,
      businessId: program.businessId,
      branchId: program.branchId,
      createdAt: program.createdAt,
    });
  }

  async update(
    program: Program,
    event: ProgramDesignChanged | null,
  ): Promise<Result<void, SaveProgramError>> {
    let updated: { id: string }[];
    try {
      // A savepoint keeps the caller's transaction usable after a unique violation.
      updated = await this.tx.transaction((savepoint) =>
        savepoint
          .update(programs)
          .set(rowOf(program))
          .where(eq(programs.id, program.id))
          .returning({ id: programs.id }),
      );
    } catch (error) {
      if (postgresErrorCode(error) === UNIQUE_VIOLATION) {
        return err(domainError("branch_has_active_program"));
      }
      throw error;
    }
    if (updated.length !== 1) throw new Error("program not visible to the current user");
    if (event) {
      await this.tx.insert(outboxEvents).values({
        id: event.id,
        businessId: event.businessId,
        type: event.type,
        payload: event.payload,
        occurredAt: event.occurredAt,
      });
    }
    return ok(undefined);
  }
}

/** Cards of the program still in their cycle (not voided): they lock the stamp count (§2.2). */
export class DrizzleProgramUsage implements ProgramUsage {
  constructor(private readonly tx: Transaction) {}

  async hasCardsInProgress(programId: ProgramId): Promise<boolean> {
    const [row] = await this.tx
      .select({ id: cards.id })
      .from(cards)
      .where(and(eq(cards.programId, programId), ne(cards.status, "voided")))
      .limit(1);
    return row !== undefined;
  }
}

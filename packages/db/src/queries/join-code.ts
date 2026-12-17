import "server-only";
import type { ProgramId } from "@fidelly/domain";
import { eq } from "drizzle-orm";
import type { Transaction } from "../client";
import { programs } from "../schema";

/** The code of the program's public sign-up link; RLS limits it to the owner's own programs. */
export async function programJoinCode(
  tx: Transaction,
  programId: ProgramId,
): Promise<string | null> {
  const [row] = await tx
    .select({ joinCode: programs.joinCode })
    .from(programs)
    .where(eq(programs.id, programId));
  return row?.joinCode ?? null;
}

import "server-only";
import type { BranchId } from "@fidelly/domain";
import { eq } from "drizzle-orm";
import type { Transaction } from "../client";
import { branches } from "../schema";

/** The code of the branch's public sign-up link; RLS limits it to the owner's own branches. */
export async function branchJoinCode(tx: Transaction, branchId: BranchId): Promise<string | null> {
  const [row] = await tx
    .select({ joinCode: branches.joinCode })
    .from(branches)
    .where(eq(branches.id, branchId));
  return row?.joinCode ?? null;
}

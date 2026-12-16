import "server-only";
import { and, eq } from "drizzle-orm";
import type { Transaction } from "../client";
import { applePasses, appleRegistrations } from "../schema";

export interface AppleDevice {
  readonly deviceLibraryId: string;
  readonly serialNumber: string;
  readonly pushToken: string;
}

/** Devices holding the card's Apple pass: who gets the update push (CLAUDE.md §4.4). */
export function appleDevicesOf(tx: Transaction, cardId: string): Promise<AppleDevice[]> {
  return tx
    .select({
      deviceLibraryId: appleRegistrations.deviceLibraryId,
      serialNumber: appleRegistrations.serialNumber,
      pushToken: appleRegistrations.pushToken,
    })
    .from(appleRegistrations)
    .innerJoin(applePasses, eq(applePasses.serialNumber, appleRegistrations.serialNumber))
    .where(and(eq(applePasses.cardId, cardId), eq(applePasses.voided, false)));
}

/** APNs said the push token is no longer valid: forget that device (Apple's instructions). */
export async function forgetAppleDevice(tx: Transaction, device: AppleDevice): Promise<void> {
  await tx
    .delete(appleRegistrations)
    .where(
      and(
        eq(appleRegistrations.deviceLibraryId, device.deviceLibraryId),
        eq(appleRegistrations.serialNumber, device.serialNumber),
        eq(appleRegistrations.pushToken, device.pushToken),
      ),
    );
}

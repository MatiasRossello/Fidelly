import type { WalletPlatform } from "@fidelly/domain";

/** The wallet the visitor's phone has (CLAUDE.md §2.7); null on a computer. */
export type VisitorPlatform = WalletPlatform | null;

/**
 * From the User-Agent: iPhone/iPod/iPad → Apple Wallet; Android → Google Wallet; anything else is
 * treated as a computer and gets a QR to open the page on the phone. iPadOS that reports itself as
 * a Mac falls in the computer case, which still works (the QR).
 */
export function platformOf(userAgent: string | null): VisitorPlatform {
  if (!userAgent) return null;
  if (/\b(iPhone|iPod|iPad)\b/.test(userAgent)) return "apple";
  if (/\bAndroid\b/.test(userAgent)) return "google";
  return null;
}

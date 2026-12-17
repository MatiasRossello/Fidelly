import "server-only";
import type { Locale, ProgramId } from "@fidelly/domain";
import { programJoinCode, withRls } from "@fidelly/db";
import QRCode from "qrcode";
import { env } from "@/env";
import { joinPath, withLocale } from "@/lib/paths";
import type { Owner } from "@/server/panel-data";
import { database } from "@/server/db";

export interface SignupLink {
  readonly url: string;
  /** PNG as a data URL (shown and downloaded) and the SVG markup (downloaded). */
  readonly png: string;
  readonly svg: string;
}

/**
 * The program's public sign-up link and its QR (CLAUDE.md §2.7). In Spanish, the default
 * language, the link has no prefix; the page follows the visitor's language from there.
 */
export async function signupLinkOf(
  owner: Owner,
  programId: ProgramId,
  locale: Locale,
): Promise<SignupLink | null> {
  const joinCode = await withRls(database(), owner.claims, (tx) => programJoinCode(tx, programId));
  if (joinCode === null) return null;
  const url = new URL(withLocale(locale, joinPath(joinCode)), env.NEXT_PUBLIC_APP_URL).toString();
  const options = { margin: 2, errorCorrectionLevel: "M" as const };
  const [png, svg] = await Promise.all([
    QRCode.toDataURL(url, { ...options, width: 1024 }),
    QRCode.toString(url, { ...options, type: "svg" }),
  ]);
  return { url, png, svg };
}

import { DrizzleEnrollmentRepository, withAnon } from "@fidelly/db";
import { findSignupBranch, localeSchema } from "@fidelly/domain";
import { getLocale, getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { JoinForm } from "@/components/enrollment/join-form";
import { env } from "@/env";
import { assetUrl } from "@/lib/assets";
import { joinPath, withLocale } from "@/lib/paths";
import { platformOf } from "@/lib/platform";
import { appleWalletAvailable } from "@/server/apple-wallet";
import { TURNSTILE_SCRIPT_ID, TURNSTILE_SCRIPT_URL } from "@/lib/turnstile";
import { database } from "@/server/db";

interface PageProps {
  readonly params: Promise<{ joinCode: string }>;
}

async function signupBranch(joinCode: string) {
  return withAnon(database(), (tx) =>
    findSignupBranch(new DrizzleEnrollmentRepository(tx), joinCode),
  );
}

export async function generateMetadata({ params }: PageProps) {
  const t = await getTranslations("join");
  const signup = await signupBranch((await params).joinCode);
  return {
    title: signup ? t("title", { business: signup.business.name }) : t("notFound"),
    robots: { index: false },
  };
}

/** Public sign-up from the branch's QR or link (CLAUDE.md §2.7). */
export default async function JoinPage({ params }: PageProps) {
  const { joinCode } = await params;
  const t = await getTranslations("join");
  const signup = await signupBranch(joinCode);
  if (!signup) notFound();
  const list = await headers();
  const platform = platformOf(list.get("user-agent"));
  const nonce = list.get("x-nonce") ?? undefined;
  const program = signup.program?.status === "active" ? signup.program : null;
  const businessLogo = signup.business.logoPath ? assetUrl(signup.business.logoPath) : null;

  return (
    <div className="flex min-h-dvh items-start justify-center px-4 py-8 sm:items-center">
      <main className="grid w-full max-w-md gap-6 rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <header className="flex items-center gap-3">
          {businessLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={businessLogo}
              alt=""
              className="size-12 rounded-lg border border-border object-contain"
            />
          ) : null}
          <div className="grid">
            <p className="text-sm text-muted-foreground">{signup.branch.name}</p>
            <h1 className="text-2xl">{signup.business.name}</h1>
          </div>
        </header>
        {program === null ? (
          <p role="status">{t("noProgram")}</p>
        ) : (
          <>
            <section
              aria-labelledby="program-title"
              className="grid gap-1 rounded-xl bg-primary-soft p-4 text-primary-soft-foreground"
            >
              <h2 id="program-title" className="text-lg">
                {program.name}
              </h2>
              <p>
                {t("reward", {
                  stamps: program.stampsRequired,
                  reward: program.rewardDescription,
                })}
              </p>
            </section>
            {platform === null ? (
              <DesktopNotice joinCode={joinCode} />
            ) : (
              <>
                <noscript>
                  <p className="rounded-lg border border-border bg-surface-elevated px-3 py-2 text-sm">
                    {t("noScript")}
                  </p>
                </noscript>
                <script
                  id={TURNSTILE_SCRIPT_ID}
                  src={TURNSTILE_SCRIPT_URL}
                  async
                  defer
                  nonce={nonce}
                />
                <JoinForm
                  joinCode={joinCode}
                  platform={platform}
                  turnstileSiteKey={env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
                  appleAvailable={appleWalletAvailable()}
                />
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}

/** On a computer: a QR to open this same page on the phone (CLAUDE.md §2.7). */
async function DesktopNotice({ joinCode }: { readonly joinCode: string }) {
  const t = await getTranslations("join");
  const locale = localeSchema.parse(await getLocale());
  const url = new URL(withLocale(locale, joinPath(joinCode)), env.NEXT_PUBLIC_APP_URL).toString();
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 240, errorCorrectionLevel: "M" });
  return (
    <div className="grid justify-items-center gap-3 text-center">
      <p>{t("desktop")}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={qr} alt={t("desktopQrAlt")} width={240} height={240} className="rounded-lg" />
      <p className="text-sm break-all text-muted-foreground">{url}</p>
    </div>
  );
}

import { DrizzleEnrollmentRepository, withAnon } from "@fidelly/db";
import { findSignupBranch, localeSchema } from "@fidelly/domain";
import { Gift, MapPin } from "lucide-react";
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
    <div className="min-h-dvh bg-background">
      <div className="bg-primary px-4 pt-10 pb-24 text-primary-foreground dark:bg-primary-soft dark:text-primary-soft-foreground">
        <header className="mx-auto grid max-w-md justify-items-center gap-3 text-center">
          {businessLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={businessLogo}
              alt=""
              className="size-20 rounded-2xl bg-white object-contain p-1.5 shadow-lg ring-4 ring-white/20"
            />
          ) : (
            <span
              aria-hidden="true"
              className="grid size-20 place-items-center rounded-2xl bg-white/15 text-3xl font-extrabold ring-4 ring-white/10"
            >
              {signup.business.name.charAt(0).toUpperCase()}
            </span>
          )}
          <div className="grid gap-1">
            <h1 className="text-2xl sm:text-3xl text-balance">{signup.business.name}</h1>
            <p className="flex items-center justify-center gap-1.5 text-sm opacity-85">
              <MapPin aria-hidden="true" className="size-4" />
              {signup.branch.name}
            </p>
          </div>
        </header>
      </div>

      <main className="mx-auto -mt-16 grid max-w-md gap-4 px-4 pb-10">
        {!signup.available ? (
          // Suspended business (Fase 6): a neutral message, nothing about why.
          <p role="status" className="surface-card p-6 text-center">
            {t("unavailable")}
          </p>
        ) : program === null ? (
          <p role="status" className="surface-card p-6 text-center">
            {t("noProgram")}
          </p>
        ) : (
          <>
            <section
              aria-labelledby="program-title"
              className="grid gap-4 surface-card p-5 shadow-[var(--shadow-raised)]"
            >
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground"
                >
                  <Gift className="size-5" />
                </span>
                <div className="grid gap-0.5">
                  <h2 id="program-title" className="text-lg">
                    {program.name}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {t("reward", {
                      stamps: program.stampsRequired,
                      reward: program.rewardDescription,
                    })}
                  </p>
                </div>
              </div>
              <ol aria-hidden="true" className="grid grid-cols-10 gap-1.5">
                {Array.from({ length: program.stampsRequired }, (_, index) =>
                  index + 1 === program.stampsRequired ? (
                    <li
                      key={index}
                      className="grid aspect-square place-items-center rounded-full bg-accent text-accent-foreground"
                    >
                      <Gift className="size-3.5" />
                    </li>
                  ) : (
                    <li
                      key={index}
                      className="aspect-square rounded-full border-2 border-dashed border-border bg-surface"
                    />
                  ),
                )}
              </ol>
            </section>
            <div className="grid gap-4 surface-card p-5">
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
            </div>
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

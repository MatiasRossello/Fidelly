import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { MfaChallengeForm } from "@/components/auth/auth-forms";
import { paths, safeNextPath, withLocale } from "@/lib/paths";
import { requireUser } from "@/server/auth/guards";
import { sessionStep } from "@/server/auth/session";

export async function generateMetadata() {
  const t = await getTranslations("auth.mfa");
  return { title: t("title") };
}

export default async function MfaPage({ searchParams }: PageProps<"/[locale]/login/mfa">) {
  const { supabase, claims, locale } = await requireUser();
  const query = await searchParams;
  const next = safeNextPath(
    typeof query.next === "string" ? query.next : null,
    withLocale(locale, paths.panel),
  );
  const step = await sessionStep(supabase, claims);
  if (step === "ended") redirect(withLocale(locale, paths.login));
  if (step === "ok") {
    // Already aal2, or no factor at all: the superadmin area needs one set up first. The setup
    // page works without a business (a superadmin may not own one).
    redirect(
      claims.aal === "aal2"
        ? next
        : `${withLocale(locale, paths.mfaSetup)}?next=${encodeURIComponent(next)}`,
    );
  }
  const t = await getTranslations("auth.mfa");
  return (
    <>
      <div className="grid gap-1">
        <h1 className="text-2xl">{t("title")}</h1>
        <p className="text-muted-foreground">{t("subtitle")}</p>
      </div>
      <MfaChallengeForm next={next} />
    </>
  );
}

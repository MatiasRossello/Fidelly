import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { OnboardingForm } from "@/components/auth/auth-forms";
import { paths, withLocale } from "@/lib/paths";
import { requireFullySignedInUser } from "@/server/auth/guards";
import { findBusinessOf } from "@/server/business";

export async function generateMetadata() {
  const t = await getTranslations("auth.onboarding");
  return { title: t("title") };
}

/** First sign-in without a business (Google, or a sign-up whose name was rejected). */
export default async function OnboardingPage() {
  const { claims, locale } = await requireFullySignedInUser();
  if (await findBusinessOf(claims)) redirect(withLocale(locale, paths.panel));
  const metadata = (claims.user_metadata ?? {}) as Record<string, unknown>;
  const defaultName = typeof metadata.business_name === "string" ? metadata.business_name : "";
  const t = await getTranslations("auth.onboarding");
  return (
    <>
      <div className="grid gap-1">
        <h1 className="text-2xl">{t("title")}</h1>
        <p className="text-muted-foreground">{t("subtitle")}</p>
      </div>
      <OnboardingForm defaultName={defaultName} />
    </>
  );
}

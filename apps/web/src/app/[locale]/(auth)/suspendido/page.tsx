import { PauseCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { paths, withLocale } from "@/lib/paths";
import { requireFullySignedInUser } from "@/server/auth/guards";
import { findBusinessOf } from "@/server/business";

export async function generateMetadata() {
  const t = await getTranslations("auth.suspended");
  return { title: t("title"), robots: { index: false } };
}

/**
 * Where the owner of a suspended business lands (Fase 6): the panel is closed until the
 * platform reactivates it. Anyone else goes back where they belong.
 */
export default async function SuspendedPage() {
  const { claims, locale } = await requireFullySignedInUser();
  const business = await findBusinessOf(claims);
  if (!business) redirect(withLocale(locale, paths.onboarding));
  if (business.status !== "suspended") redirect(withLocale(locale, paths.panel));
  const t = await getTranslations("auth.suspended");
  return (
    <div className="grid gap-6">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <PauseCircle aria-hidden="true" className="size-7" />
      </span>
      <div className="grid gap-2">
        <h1 className="text-4xl">{t("title")}</h1>
        <p className="text-muted-foreground">{t("body", { business: business.name })}</p>
        <p className="text-muted-foreground">{t("contact")}</p>
      </div>
      <div>
        <SignOutButton />
      </div>
    </div>
  );
}

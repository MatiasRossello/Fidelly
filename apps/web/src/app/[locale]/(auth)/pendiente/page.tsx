import { Clock } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { paths, withLocale } from "@/lib/paths";
import { socialLinks } from "@/lib/site";
import { requireFullySignedInUser } from "@/server/auth/guards";
import { findBusinessOf } from "@/server/business";

export async function generateMetadata() {
  const t = await getTranslations("auth.pending");
  return { title: t("title"), robots: { index: false } };
}

/**
 * Where the owner of a new business lands until the platform activates it (ADR 0015).
 * Anyone else goes back where they belong.
 */
export default async function PendingPage() {
  const { claims, locale } = await requireFullySignedInUser();
  const business = await findBusinessOf(claims);
  if (!business) redirect(withLocale(locale, paths.onboarding));
  if (business.status === "suspended") redirect(withLocale(locale, paths.suspended));
  if (business.status === "active") redirect(withLocale(locale, paths.panel));
  const t = await getTranslations("auth.pending");
  return (
    <div className="grid gap-6">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary-soft-foreground">
        <Clock aria-hidden="true" className="size-7" />
      </span>
      <div className="grid gap-2">
        <h1 className="text-4xl">{t("title")}</h1>
        <p className="text-muted-foreground">{t("body", { business: business.name })}</p>
        <p className="text-muted-foreground">
          <a
            href={socialLinks.instagram}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-primary underline underline-offset-4"
          >
            {t("contact")}
          </a>
        </p>
      </div>
      <div>
        <SignOutButton />
      </div>
    </div>
  );
}

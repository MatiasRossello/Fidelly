import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { paths, withLocale } from "@/lib/paths";
import { requireUser } from "@/server/auth/guards";
import { sessionStep } from "@/server/auth/session";

export async function generateMetadata() {
  const t = await getTranslations("auth.reset");
  return { title: t("title") };
}

/** Reached from the recovery email: the link already signed the user in. */
export default async function ResetPasswordPage() {
  const { supabase, claims, locale } = await requireUser();
  const step = await sessionStep(supabase, claims);
  if (step === "ended") redirect(`${withLocale(locale, paths.login)}?error=link`);
  if (step === "mfa") {
    const next = encodeURIComponent(withLocale(locale, paths.resetPassword));
    redirect(`${withLocale(locale, paths.loginMfa)}?next=${next}`);
  }
  const t = await getTranslations("auth.reset");
  return (
    <>
      <h1 className="text-4xl">{t("title")}</h1>
      <ResetPasswordForm />
    </>
  );
}

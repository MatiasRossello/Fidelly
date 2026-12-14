import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { paths, withLocale } from "@/lib/paths";
import { requireUser } from "@/server/auth/guards";
import { needsMfaStep } from "@/server/auth/session";

export async function generateMetadata() {
  const t = await getTranslations("auth.reset");
  return { title: t("title") };
}

/** Reached from the recovery email: the link already signed the user in. */
export default async function ResetPasswordPage() {
  const { supabase, claims, locale } = await requireUser();
  if (await needsMfaStep(supabase, claims)) {
    const next = encodeURIComponent(withLocale(locale, paths.resetPassword));
    redirect(`${withLocale(locale, paths.loginMfa)}?next=${next}`);
  }
  const t = await getTranslations("auth.reset");
  return (
    <>
      <h1 className="text-2xl">{t("title")}</h1>
      <ResetPasswordForm />
    </>
  );
}

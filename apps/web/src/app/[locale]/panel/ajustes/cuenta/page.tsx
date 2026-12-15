import { getTranslations } from "next-intl/server";
import { ChangePasswordForm, MfaSettings } from "@/components/auth/account-forms";
import { redirect } from "next/navigation";
import { paths, withLocale } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";
import { listVerifiedFactors } from "@/server/auth/session";

export async function generateMetadata() {
  const t = await getTranslations("account");
  return { title: t("title") };
}

export default async function AccountPage() {
  const { supabase, claims, locale } = await requireOwner();
  const factors = await listVerifiedFactors(supabase);
  if (!factors) redirect(withLocale(locale, paths.login));
  const t = await getTranslations("account");
  return (
    <div className="grid gap-8">
      <h1 className="text-3xl">{t("title")}</h1>
      <section
        aria-labelledby="mfa-title"
        className="grid gap-3 rounded-2xl border border-border bg-surface p-6"
      >
        <h2 id="mfa-title" className="text-xl">
          {t("mfa.title")}
        </h2>
        <MfaSettings factorId={factors[0]?.id ?? null} sessionIsAal2={claims.aal === "aal2"} />
      </section>
      <section
        aria-labelledby="password-title"
        className="grid gap-3 rounded-2xl border border-border bg-surface p-6"
      >
        <h2 id="password-title" className="text-xl">
          {t("password.title")}
        </h2>
        <ChangePasswordForm />
      </section>
    </div>
  );
}

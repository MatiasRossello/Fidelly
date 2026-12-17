import { KeyRound, ShieldCheck, Smartphone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { ChangePasswordForm, MfaSettings } from "@/components/auth/account-forms";
import { SettingsCard, SettingsHeader } from "@/components/settings/settings-ui";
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
  const settings = await getTranslations("sections.settings");
  return (
    <div className="grid max-w-3xl gap-6">
      <SettingsHeader
        icon={ShieldCheck}
        title={t("title")}
        description={settings("accountDescription")}
        backLabel={settings("title")}
      />
      <SettingsCard id="mfa" icon={Smartphone} title={t("mfa.title")}>
        <MfaSettings factorId={factors[0]?.id ?? null} sessionIsAal2={claims.aal === "aal2"} />
      </SettingsCard>
      <SettingsCard id="password" icon={KeyRound} title={t("password.title")}>
        <ChangePasswordForm />
      </SettingsCard>
    </div>
  );
}

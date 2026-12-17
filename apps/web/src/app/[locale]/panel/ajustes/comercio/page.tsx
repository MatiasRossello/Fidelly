import { settingsOf } from "@fidelly/domain";
import { Cake, ImageIcon, Store } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { BirthdayForm } from "@/components/settings/birthday-form";
import { BusinessForm } from "@/components/settings/business-form";
import { BusinessLogo } from "@/components/settings/business-logo";
import { SettingsCard, SettingsHeader } from "@/components/settings/settings-ui";
import { requireOwner } from "@/server/auth/guards";

export async function generateMetadata() {
  const t = await getTranslations("settings.business");
  return { title: t("title") };
}

export default async function BusinessSettingsPage() {
  const { business } = await requireOwner();
  const t = await getTranslations("settings.business");
  const settings = await getTranslations("sections.settings");
  return (
    <div className="grid max-w-3xl gap-6">
      <SettingsHeader
        icon={Store}
        title={t("title")}
        description={settings("businessDescription")}
        backLabel={settings("title")}
      />
      <SettingsCard
        id="logo"
        icon={ImageIcon}
        title={t("logoTitle")}
        description={t("logoDescription")}
      >
        <BusinessLogo logoPath={business.logoPath} />
      </SettingsCard>
      <SettingsCard
        id="business"
        icon={Store}
        title={t("nameTitle")}
        description={t("nameDescription")}
      >
        <BusinessForm settings={settingsOf(business)} />
      </SettingsCard>
      <SettingsCard
        id="cumpleanos"
        icon={Cake}
        tone="butter"
        title={t("birthday.title")}
        description={t("birthday.description")}
      >
        <BirthdayForm initial={business.birthday} />
      </SettingsCard>
    </div>
  );
}

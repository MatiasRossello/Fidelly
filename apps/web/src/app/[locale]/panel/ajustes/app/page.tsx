import { MonitorDown } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { InstallApp } from "@/components/settings/install-app";
import { SettingsCard, SettingsHeader } from "@/components/settings/settings-ui";
import { requireOwner } from "@/server/auth/guards";

export async function generateMetadata() {
  const t = await getTranslations("settings.app");
  return { title: t("title") };
}

/** Ajustes → Instalar app: the panel in a window of its own on the computer (web app manifest). */
export default async function InstallAppPage() {
  await requireOwner();
  const t = await getTranslations("settings.app");
  const settings = await getTranslations("sections.settings");
  return (
    <div className="grid max-w-3xl gap-6">
      <SettingsHeader
        icon={MonitorDown}
        title={t("title")}
        description={t("intro")}
        backLabel={settings("title")}
      />
      <SettingsCard
        id="install"
        icon={MonitorDown}
        title={t("cardTitle")}
        description={t("cardDescription")}
      >
        <InstallApp />
      </SettingsCard>
    </div>
  );
}

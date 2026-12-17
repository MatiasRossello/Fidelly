import { settingsOf } from "@fidelly/domain";
import { getTranslations } from "next-intl/server";
import { BirthdayForm } from "@/components/settings/birthday-form";
import { BusinessForm } from "@/components/settings/business-form";
import { BusinessLogo } from "@/components/settings/business-logo";
import { requireOwner } from "@/server/auth/guards";

export async function generateMetadata() {
  const t = await getTranslations("settings.business");
  return { title: t("title") };
}

export default async function BusinessSettingsPage() {
  const { business } = await requireOwner();
  const t = await getTranslations("settings.business");
  return (
    <div className="grid gap-8">
      <h1 className="text-3xl">{t("title")}</h1>
      <section
        aria-labelledby="logo-title"
        className="grid gap-3 rounded-2xl border border-border bg-surface p-6"
      >
        <h2 id="logo-title" className="text-xl">
          {t("logoTitle")}
        </h2>
        <BusinessLogo logoPath={business.logoPath} />
      </section>
      <section
        aria-labelledby="business-title"
        className="grid gap-3 rounded-2xl border border-border bg-surface p-6"
      >
        <h2 id="business-title" className="text-xl">
          {t("nameTitle")}
        </h2>
        <BusinessForm settings={settingsOf(business)} />
      </section>
      <section
        id="cumpleanos"
        aria-labelledby="birthday-title"
        className="grid gap-3 rounded-2xl border border-border bg-surface p-6"
      >
        <h2 id="birthday-title" className="text-xl">
          {t("birthday.title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("birthday.description")}</p>
        <BirthdayForm initial={business.birthday} />
      </section>
    </div>
  );
}

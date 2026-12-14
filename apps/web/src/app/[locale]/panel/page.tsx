import { getTranslations } from "next-intl/server";
import { requireOwner } from "@/server/auth/guards";

export async function generateMetadata() {
  const t = await getTranslations("panel");
  return { title: t("title") };
}

export default async function PanelPage() {
  const { business } = await requireOwner();
  const t = await getTranslations("panel");
  return (
    <div className="grid gap-2">
      <h1 className="text-3xl">{t("welcome", { business: business.name })}</h1>
      <p className="text-muted-foreground">{t("placeholder")}</p>
    </div>
  );
}

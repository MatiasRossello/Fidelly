import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("legal.privacy");
  return { title: t("title") };
}

/** [PENDIENTE] Legal text from a lawyer (Ley 25.326); placeholder until then. */
export default async function Page() {
  const t = await getTranslations("legal");
  return (
    <main className="mx-auto grid max-w-2xl gap-4 px-4 py-10">
      <h1 className="text-3xl">{t("privacy.title")}</h1>
      <p>{t("privacy.body")}</p>
      <p className="text-sm text-muted-foreground">{t("draft")}</p>
    </main>
  );
}

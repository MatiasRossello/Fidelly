import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("passLink");
  return { title: t("expiredTitle") };
}

/** Where an expired or unknown reissue QR lands (CLAUDE.md §2.7). */
export default async function Page() {
  const t = await getTranslations("passLink");
  return (
    <main className="mx-auto grid max-w-md gap-4 px-4 py-16 text-center">
      <h1 className="text-2xl sm:text-3xl">{t("expiredTitle")}</h1>
      <p>{t("expiredBody")}</p>
    </main>
  );
}

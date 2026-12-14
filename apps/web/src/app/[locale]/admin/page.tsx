import { getTranslations } from "next-intl/server";
import { requirePlatformAdmin } from "@/server/auth/guards";

/** Superadmin entry (Fase 6). For now it only proves the barrier: aal2 + platform_admins. */
export default async function AdminPage() {
  await requirePlatformAdmin();
  const t = await getTranslations("admin");
  return (
    <main className="p-6">
      <h1 className="text-3xl">{t("title")}</h1>
    </main>
  );
}

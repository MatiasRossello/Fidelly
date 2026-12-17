import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { AdminNav } from "@/components/admin/admin-nav";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { PreferencesMenu } from "@/components/preferences-menu";
import { requirePlatformAdmin } from "@/server/auth/guards";

export async function generateMetadata() {
  const t = await getTranslations("admin");
  return {
    title: { template: `%s · ${t("title")}`, default: t("title") },
    robots: { index: false },
  };
}

/**
 * Superadmin shell (FASES.md, Fase 6): 2FA and platform_admins checked here and again in each
 * query. Its own navigation, apart from any business panel.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requirePlatformAdmin();
  const common = await getTranslations("common");
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <a
        href="#contenido"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {common("skipToContent")}
      </a>
      <aside className="flex flex-wrap items-start justify-between gap-4 border-b border-border/70 bg-surface p-4 lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-b-0 lg:p-5">
        <AdminNav />
        <div className="flex items-center gap-2">
          <PreferencesMenu />
          <SignOutButton variant="ghost" />
        </div>
      </aside>
      <main
        id="contenido"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-12 outline-none sm:px-6 lg:px-10 lg:pt-10"
      >
        {children}
      </main>
    </div>
  );
}

import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { SignOutButton } from "@/components/auth/account-forms";
import { Link } from "@/i18n/navigation";
import { paths } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";

/** Temporary panel shell; the accessible navigation arrives in task 9. */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const { business } = await requireOwner();
  const t = await getTranslations("panel");
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border p-4">
        <Link href={paths.panel} className="font-heading text-xl font-extrabold text-primary">
          {business.name}
        </Link>
        <nav className="flex items-center gap-2" aria-label={t("title")}>
          <Link
            href={paths.businessSettings}
            className="px-2 text-sm font-medium underline-offset-4 hover:underline"
          >
            {t("business")}
          </Link>
          <Link
            href={paths.account}
            className="px-2 text-sm font-medium underline-offset-4 hover:underline"
          >
            {t("account")}
          </Link>
          <SignOutButton />
        </nav>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 p-6">{children}</main>
    </div>
  );
}

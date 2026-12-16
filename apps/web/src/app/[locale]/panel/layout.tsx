import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { BottomNav, Sidebar } from "@/components/panel/panel-nav";
import { Link } from "@/i18n/navigation";
import { paths } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";
import { displayNameOf } from "@/server/auth/session";

/**
 * Panel shell (CLAUDE.md §7): sidebar from lg up, bottom bar on phones, skip link first in the
 * tab order, and one <main> landmark that receives focus from the skip link.
 */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const { business, claims } = await requireOwner();
  const account = { name: displayNameOf(claims), email: claims.email ?? "" };
  const common = await getTranslations("common");
  return (
    <div className="flex min-h-dvh">
      <a
        href="#contenido"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {common("skipToContent")}
      </a>
      {/* The printable QR page prints only its own content. */}
      <div className="contents print:hidden">
        <Sidebar businessName={business.name} account={account} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center border-b border-border bg-surface px-4 py-3 lg:hidden print:hidden">
          <Link href={paths.panel} className="font-heading text-lg font-extrabold text-primary">
            {business.name}
          </Link>
        </header>
        <main
          id="contenido"
          tabIndex={-1}
          className="mx-auto w-full max-w-5xl flex-1 p-4 pb-28 outline-none animate-in fade-in duration-200 sm:p-6 lg:p-8 lg:pb-8"
        >
          {children}
        </main>
      </div>
      <div className="contents print:hidden">
        <BottomNav account={account} />
      </div>
    </div>
  );
}

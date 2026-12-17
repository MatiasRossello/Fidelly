import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { AccountMenu } from "@/components/panel/account-menu";
import { MobileHeaderLead } from "@/components/panel/mobile-header-lead";
import { BottomNav, Sidebar } from "@/components/panel/panel-nav";
import { assetUrl } from "@/lib/assets";
import { requireOwner } from "@/server/auth/guards";
import { displayNameOf } from "@/server/auth/session";

/** The panel is private: never indexed (Fase 6, SEO). */
export const metadata: Metadata = { robots: { index: false, follow: false } };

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
        <Sidebar
          businessName={business.name}
          logoUrl={business.logoPath ? assetUrl(business.logoPath) : null}
          account={account}
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border/70 bg-surface/95 px-4 py-2.5 backdrop-blur lg:hidden print:hidden">
          <MobileHeaderLead />
          <AccountMenu account={account} compact />
        </header>
        <main
          id="contenido"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-[calc(7.5rem+env(safe-area-inset-bottom))] outline-none animate-in fade-in duration-200 sm:px-6 lg:px-10 lg:pt-10 lg:pb-12 print:max-w-none print:p-0"
        >
          {children}
        </main>
      </div>
      <div className="contents print:hidden">
        <BottomNav />
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BrandPanel } from "@/components/auth/brand-panel";
import { Isotype } from "@/components/brand/isotype";
import { PreferencesMenu } from "@/components/preferences-menu";
import { Link } from "@/i18n/navigation";

/** Sign-in screens are not content: never indexed (Fase 6, SEO). */
export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Shell for the sign-up, login and recovery screens: the form on its own column (mobile first)
 * and, from lg up, the brand panel beside it.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-4 lg:p-4">
      <div className="flex min-h-dvh flex-col lg:min-h-0">
        <header className="flex items-center justify-between gap-4 px-5 py-4 lg:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl font-heading text-xl font-extrabold text-primary"
          >
            <Isotype size={32} priority />
            Fidelly
          </Link>
          <PreferencesMenu />
        </header>
        <main className="flex flex-1 items-start justify-center px-5 pt-6 pb-12 sm:items-center lg:px-8">
          <div className="grid w-full max-w-sm gap-6">{children}</div>
        </main>
      </div>
      <BrandPanel />
    </div>
  );
}

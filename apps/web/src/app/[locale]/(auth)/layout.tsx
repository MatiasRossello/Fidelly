import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { LocaleSelect } from "@/components/locale-select";
import { ThemeSelect } from "@/components/theme-select";
import { Link } from "@/i18n/navigation";

/** Shell for the sign-up, login and recovery screens: centred card, mobile first. */
export default async function AuthLayout({ children }: { children: ReactNode }) {
  const common = await getTranslations("common");
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center justify-between gap-4 p-4">
        <Link href="/" className="font-heading text-xl font-extrabold text-primary">
          {common("brand")}
        </Link>
        <div className="flex flex-wrap items-center gap-4">
          <LocaleSelect />
          <ThemeSelect />
        </div>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 py-8 sm:items-center">
        <div className="grid w-full max-w-md gap-6 rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}

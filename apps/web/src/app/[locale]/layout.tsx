import "@fidelly/ui/globals.css";
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Plus_Jakarta_Sans } from "next/font/google";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { StyleNonce } from "@/components/style-nonce";
import { ThemeProvider } from "@/components/theme-provider";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("metadata");
  return { title: t("title"), description: t("description") };
}

export default async function LocaleLayout({ children }: { children: ReactNode }) {
  // Resolved from next/root-params in src/i18n/request.ts (unknown locales → 404).
  const locale = await getLocale();
  // Set by src/proxy.ts for every request (CSP with nonces, CLAUDE.md §6.6).
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html lang={locale} className={jakarta.variable} suppressHydrationWarning>
      <body>
        <StyleNonce nonce={nonce} />
        <ThemeProvider nonce={nonce}>
          <NextIntlClientProvider>{children}</NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

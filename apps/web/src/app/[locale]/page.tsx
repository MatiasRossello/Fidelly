import { buttonVariants } from "@fidelly/ui/components/button";
import { getTranslations } from "next-intl/server";
import { LocaleSelect } from "@/components/locale-select";
import { ThemeSelect } from "@/components/theme-select";
import { Link } from "@/i18n/navigation";

/** Temporary home until the public landing (Fase 6). */
export default async function HomePage() {
  const t = await getTranslations("home");
  const common = await getTranslations("common");

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center justify-between gap-4 p-4">
        <span className="font-heading text-xl font-extrabold text-primary">{common("brand")}</span>
        <div className="flex flex-wrap items-center gap-4">
          <LocaleSelect />
          <ThemeSelect />
        </div>
      </header>
      <main className="mx-auto flex max-w-2xl flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
        <h1 className="text-4xl">{t("title")}</h1>
        <p className="text-lg text-muted-foreground">{t("subtitle")}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/registro" className={buttonVariants({ size: "lg" })}>
            {t("signUp")}
          </Link>
          <Link href="/login" className={buttonVariants({ size: "lg", variant: "outline" })}>
            {t("login")}
          </Link>
        </div>
      </main>
    </div>
  );
}

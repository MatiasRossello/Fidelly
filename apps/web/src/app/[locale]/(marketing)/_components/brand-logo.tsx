import { useTranslations } from "next-intl";

import { cn } from "@fidelly/ui/lib/utils";

import { Link } from "@/i18n/navigation";
import { Isotype } from "./isotype";

/** Isotype + wordmark. [PENDIENTE] Replace with the final SVG logo. */
export function BrandLogo({ className }: { className?: string }) {
  const t = useTranslations("Common");
  return (
    <Link
      href="/"
      className={cn(
        "inline-flex items-center gap-2 rounded-lg text-xl font-extrabold tracking-tight",
        className,
      )}
    >
      <Isotype size={36} priority className="size-9" />
      <span>{t("brand")}</span>
    </Link>
  );
}

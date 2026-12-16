import { Button } from "@fidelly/ui/components/button";
import { SearchX } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { paths } from "@/lib/paths";

/**
 * Something of the panel that does not exist, or belongs to another business (the answer is the
 * same: it never reveals which). Replaces Next's default page, whose inline styles the CSP blocks.
 */
export default async function PanelNotFound() {
  const t = await getTranslations("state");
  return (
    <div className="grid justify-items-center gap-4 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
      <SearchX aria-hidden="true" className="size-10 text-muted-foreground" />
      <h1 className="text-2xl">{t("notFoundTitle")}</h1>
      <p className="max-w-md text-muted-foreground">{t("notFoundBody")}</p>
      <Button asChild>
        <Link href={paths.panel}>{t("notFoundAction")}</Link>
      </Button>
    </div>
  );
}

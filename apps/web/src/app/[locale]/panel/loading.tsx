import { Skeleton } from "@fidelly/ui/components/skeleton";
import { getTranslations } from "next-intl/server";

/** Loading state for every panel section while its server data arrives. */
export default async function PanelLoading() {
  const t = await getTranslations("state");
  return (
    <div className="grid gap-6" aria-busy="true">
      <p role="status" className="sr-only">
        {t("loading")}
      </p>
      <Skeleton className="h-9 w-48" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}

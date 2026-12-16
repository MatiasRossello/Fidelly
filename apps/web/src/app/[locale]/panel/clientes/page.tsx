import { Badge } from "@fidelly/ui/components/badge";
import { Button } from "@fidelly/ui/components/button";
import { Input } from "@fidelly/ui/components/input";
import { Label } from "@fidelly/ui/components/label";
import { ChevronRight, Search, Users } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/panel/empty-state";
import { sectionMetadata } from "@/components/panel/section-page";
import { Link } from "@/i18n/navigation";
import { customerPath, paths } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";
import { loadCustomers } from "@/server/panel-data";

export function generateMetadata() {
  return sectionMetadata("customers");
}

/** Customers with their card; search by name or email (CLAUDE.md §7, Clientes, first version). */
export default async function CustomersPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ readonly q?: string | string[] }>;
}) {
  const owner = await requireOwner();
  const { q } = await searchParams;
  const search = typeof q === "string" ? q.trim() : "";
  const customers = await loadCustomers(owner, search);
  const t = await getTranslations("customers");
  const section = await getTranslations("sections.customers");
  const format = await getFormatter();

  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <h1 className="text-3xl">{section("title")}</h1>
        <p className="text-muted-foreground">{t("intro")}</p>
      </div>

      <form role="search" className="flex flex-wrap items-end gap-2" action="">
        <div className="grid min-w-60 flex-1 gap-1.5">
          <Label htmlFor="customer-search">{t("searchLabel")}</Label>
          <Input
            id="customer-search"
            name="q"
            type="search"
            defaultValue={search}
            maxLength={100}
            className="h-11 text-base"
          />
        </div>
        <Button type="submit" variant="outline" className="h-11">
          <Search aria-hidden="true" />
          {t("search")}
        </Button>
      </form>

      {customers.length === 0 ? (
        search === "" ? (
          <EmptyState
            icon={Users}
            title={t("emptyTitle")}
            action={
              <Button asChild>
                <Link href={paths.branches}>{t("emptyAction")}</Link>
              </Button>
            }
          >
            {t("emptyBody")}
          </EmptyState>
        ) : (
          <EmptyState icon={Search} title={t("noResultsTitle")}>
            {t("noResultsBody", { search })}
          </EmptyState>
        )
      ) : (
        <ul className="grid gap-2" aria-label={t("listLabel")}>
          {customers.map((customer) => (
            <li key={customer.id}>
              <Link
                href={customerPath(customer.id)}
                className="flex min-h-16 items-center gap-4 rounded-xl border border-border bg-surface px-4 py-3 hover:bg-surface-elevated"
              >
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <span className="truncate font-semibold">
                    {customer.firstName} {customer.lastName}
                  </span>
                  <span className="truncate text-sm text-muted-foreground">
                    {customer.email} · {customer.branchName} ·{" "}
                    {format.dateTime(customer.createdAt, { dateStyle: "medium" })}
                  </span>
                </div>
                {customer.card ? (
                  <span className="flex shrink-0 items-center gap-2 text-sm">
                    {customer.card.status === "reward_available" ? (
                      <Badge className="bg-accent text-accent-foreground">{t("reward")}</Badge>
                    ) : null}
                    {t("progress", {
                      stamps: customer.card.stamps,
                      required: customer.card.stampsRequired,
                    })}
                  </span>
                ) : null}
                <ChevronRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

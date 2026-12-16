import { Badge } from "@fidelly/ui/components/badge";
import { Button } from "@fidelly/ui/components/button";
import { Cake, History } from "lucide-react";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { AdjustStampsForm } from "@/components/customers/adjust-stamps-form";
import { CustomerPrivacy } from "@/components/customers/customer-privacy";
import { CustomerTags } from "@/components/customers/customer-tags";
import { ReissuePass } from "@/components/customers/reissue-pass";
import { BackLink } from "@/components/panel/back-link";
import { EmptyState } from "@/components/panel/empty-state";
import { Link } from "@/i18n/navigation";
import { paths } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";
import { loadCustomer, loadTags } from "@/server/panel-data";

export async function generateMetadata() {
  const t = await getTranslations("customers.profile");
  return { title: t("title") };
}

function Section({
  id,
  title,
  children,
}: {
  readonly id: string;
  readonly title: string;
  readonly children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="grid gap-4 rounded-2xl border border-border bg-surface p-5"
    >
      <h2 id={id} className="text-xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * Customer page (CLAUDE.md §7.2): data and consents, card, tags, manual adjustment, reissue,
 * history, and the requests of Ley 25.326 (copy of the data, erasure).
 */
export default async function CustomerPage({
  params,
}: {
  readonly params: Promise<{ readonly id: string }>;
}) {
  const owner = await requireOwner();
  const { id } = await params;
  const [customer, tags] = await Promise.all([loadCustomer(owner, id), loadTags(owner)]);
  if (customer === null) notFound();
  const t = await getTranslations("customers.profile");
  const format = await getFormatter();
  const timeZone = customer.branch.timezone;
  const { card } = customer;

  return (
    <div className="grid gap-6">
      <BackLink href={paths.customers}>{t("back")}</BackLink>
      <div className="grid gap-1">
        <h1 className="text-3xl">
          {customer.firstName} {customer.lastName}
        </h1>
        <p className="text-muted-foreground">{customer.branch.name}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section id="customer-data" title={t("data")}>
          <dl className="grid gap-3 sm:grid-cols-[auto_1fr] sm:gap-x-6">
            <dt className="text-sm text-muted-foreground">{t("email")}</dt>
            <dd className="break-all">{customer.email}</dd>
            <dt className="text-sm text-muted-foreground">{t("birthDate")}</dt>
            <dd>
              {customer.birthDate === null
                ? "—"
                : format.dateTime(new Date(`${customer.birthDate}T12:00:00Z`), {
                    dateStyle: "long",
                    timeZone: "UTC",
                  })}
            </dd>
            <dt className="text-sm text-muted-foreground">{t("joined")}</dt>
            <dd>{format.dateTime(customer.createdAt, { dateStyle: "long", timeZone })}</dd>
            <dt className="text-sm text-muted-foreground">{t("privacy")}</dt>
            <dd>
              {t("privacyAccepted", {
                date: format.dateTime(customer.privacyAcceptedAt, {
                  dateStyle: "medium",
                  timeZone,
                }),
                version: customer.privacyTextVersion,
              })}
            </dd>
            <dt className="text-sm text-muted-foreground">{t("marketing")}</dt>
            <dd>
              {customer.marketingConsentAt === null
                ? t("marketingNo")
                : t("marketingYes", {
                    date: format.dateTime(customer.marketingConsentAt, {
                      dateStyle: "medium",
                      timeZone,
                    }),
                  })}
            </dd>
          </dl>
        </Section>

        <Section id="customer-card" title={t("card")}>
          {card === null ? (
            <p className="text-muted-foreground">{t("noCard")}</p>
          ) : (
            <div className="grid gap-3">
              <p className="text-sm text-muted-foreground">{card.programName}</p>
              <p className="text-2xl font-extrabold">
                {t("progress", { stamps: card.stamps, required: card.stampsRequired })}
              </p>
              <div className="flex flex-wrap gap-2">
                <Badge
                  variant={card.status === "voided" ? "outline" : "secondary"}
                  className={
                    card.status === "reward_available" ? "bg-accent text-accent-foreground" : ""
                  }
                >
                  {t(`status.${card.status}`)}
                </Badge>
                <Badge variant="outline">{t("cycle", { cycle: card.cycle })}</Badge>
                <Badge variant="outline">{t(`platform.${card.platform ?? "none"}`)}</Badge>
              </div>
              {card.birthdayBenefit !== null ? (
                <p className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-foreground">
                  <Cake aria-hidden="true" className="mr-2 inline size-4 align-text-bottom" />
                  {t("birthdayBenefit", {
                    benefit: card.birthdayBenefit.text,
                    date: format.dateTime(card.birthdayBenefit.expiresAt, {
                      dateStyle: "medium",
                      timeZone,
                    }),
                  })}
                </p>
              ) : null}
              {card.walletRemovedAt !== null ? (
                <p className="text-sm text-muted-foreground">
                  {t("removed", {
                    date: format.dateTime(card.walletRemovedAt, { dateStyle: "medium", timeZone }),
                  })}
                </p>
              ) : null}
            </div>
          )}
        </Section>
      </div>

      <Section id="customer-tags" title={t("tags")}>
        {tags.length === 0 ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-muted-foreground">{t("noTags")}</p>
            <Button asChild variant="outline">
              <Link href={paths.tags}>{t("createTags")}</Link>
            </Button>
          </div>
        ) : (
          <CustomerTags
            customerId={customer.id}
            tags={tags.map((tag) => ({ id: tag.id, name: tag.name }))}
            selected={customer.tags.map((tag) => tag.id)}
          />
        )}
      </Section>

      {card !== null && card.status !== "voided" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Section id="customer-adjust" title={t("adjustTitle")}>
            <AdjustStampsForm cardId={card.id} />
          </Section>
          <Section id="customer-reissue" title={t("reissueTitle")}>
            <p className="text-sm text-muted-foreground">{t("reissueBody")}</p>
            <ReissuePass cardId={card.id} />
          </Section>
        </div>
      ) : null}

      <Section id="customer-history" title={t("history")}>
        {customer.history.length === 0 ? (
          <EmptyState icon={History} title={t("historyEmptyTitle")}>
            {t("historyEmptyBody")}
          </EmptyState>
        ) : (
          <ol className="grid gap-2">
            {customer.history.map((entry) => (
              <li
                key={entry.id}
                className="grid gap-0.5 rounded-xl border border-border px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-center"
              >
                <div className="grid gap-0.5">
                  <span className="font-medium">
                    {t(`kinds.${entry.kind}`, { delta: entry.delta, count: Math.abs(entry.delta) })}
                  </span>
                  {entry.reason === null ? null : (
                    <span className="text-sm text-muted-foreground">{entry.reason}</span>
                  )}
                </div>
                <time
                  dateTime={entry.createdAt.toISOString()}
                  className="text-sm text-muted-foreground"
                >
                  {format.dateTime(entry.createdAt, {
                    dateStyle: "short",
                    timeStyle: "short",
                    timeZone,
                  })}
                </time>
              </li>
            ))}
          </ol>
        )}
      </Section>
      <Section id="customer-privacy" title={t("dataTitle")}>
        <CustomerPrivacy
          customerId={customer.id}
          name={`${customer.firstName} ${customer.lastName}`}
        />
      </Section>
    </div>
  );
}

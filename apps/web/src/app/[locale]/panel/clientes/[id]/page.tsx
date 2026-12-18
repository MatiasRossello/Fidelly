import { MANUAL_ADJUSTMENT_REASON, stampRows } from "@fidelly/domain";
import { Avatar } from "@fidelly/ui/components/avatar";
import { Badge } from "@fidelly/ui/components/badge";
import { Button } from "@fidelly/ui/components/button";
import { Cake, ChevronDown, Gift, History, SlidersHorizontal, Stamp } from "lucide-react";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { AdjustStampsForm } from "@/components/customers/adjust-stamps-form";
import { CustomerPrivacy } from "@/components/customers/customer-privacy";
import { CustomerTags } from "@/components/customers/customer-tags";
import { ReissuePass } from "@/components/customers/reissue-pass";
import { BackLink } from "@/components/panel/back-link";
import { CollapsibleSection } from "@/components/panel/collapsible-section";
import { Link } from "@/i18n/navigation";
import { paths } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";
import { loadCustomer, loadTags } from "@/server/panel-data";

export async function generateMetadata() {
  const t = await getTranslations("customers.profile");
  return { title: t("title") };
}

/** A card that folds (native <details>): its title is the toggle, closed until asked. */
function Fold({
  id,
  title,
  children,
  tone = "default",
}: {
  readonly id: string;
  readonly title: string;
  readonly children: React.ReactNode;
  readonly tone?: "default" | "danger";
}) {
  return (
    <details
      id={id}
      className={`group ${
        tone === "danger"
          ? "rounded-2xl border-2 border-dashed border-destructive/40"
          : "surface-card"
      }`}
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 font-heading text-base font-bold focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown
          aria-hidden="true"
          className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="grid gap-3 px-4 pb-4">{children}</div>
    </details>
  );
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
    <section aria-labelledby={id} className="grid gap-3 surface-card p-4">
      <h2 id={id} className="text-base">
        {title}
      </h2>
      {children}
    </section>
  );
}

const historyIcon = { scan: Stamp, manual: SlidersHorizontal, redeem: Gift } as const;
/** The history shows only the latest changes: it is a glance, not the ledger. */
const HISTORY_SHOWN = 2;

/** The card as the customer sees it: stamps earned in butter on the brand violet, centered. */
function PassPreview({
  programName,
  stamps,
  required,
  label,
}: {
  readonly programName: string;
  readonly stamps: number;
  readonly required: number;
  readonly label: string;
}) {
  return (
    <div className="grid gap-3 rounded-2xl bg-pass p-4 text-pass-foreground shadow-raised">
      <div className="flex items-start justify-between gap-3">
        <p className="font-heading text-base font-extrabold">{programName}</p>
        <p className="text-right">
          <span className="block text-[0.65rem] font-bold tracking-wider text-pass-label uppercase">
            {label}
          </span>
          <span className="font-heading text-xl font-extrabold tabular-nums">
            {stamps}/{required}
          </span>
        </p>
      </div>
      <div aria-hidden="true" className="grid gap-2">
        {stampRows(required).map((count, row, rows) => {
          const before = rows.slice(0, row).reduce((sum, size) => sum + size, 0);
          return (
            <div key={row} className="flex justify-center gap-2">
              {Array.from({ length: count }, (_, column) => {
                const earned = before + column < stamps;
                return (
                  <span
                    key={column}
                    className={`flex size-9 items-center justify-center rounded-full ${
                      earned
                        ? "bg-pass-label text-accent-foreground"
                        : "border-2 border-dashed border-pass-muted/60"
                    }`}
                  >
                    {earned ? <Stamp className="size-4" /> : null}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Customer page (CLAUDE.md §7.2), one compact screen: card and adjustment, data and tags, and
 * the rest (history, reissue, erasure) folded. Three columns from lg up; one on phones.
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
  const recent = customer.history.slice(0, HISTORY_SHOWN);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <BackLink href={paths.customers}>{t("back")}</BackLink>
      </div>
      <header className="flex items-center gap-3">
        <Avatar name={`${customer.firstName} ${customer.lastName}`} size="lg" tone="primary" />
        <div className="grid min-w-0 gap-0.5">
          <h1 className="truncate text-2xl sm:text-3xl">
            {customer.firstName} {customer.lastName}
          </h1>
          <p className="text-sm text-muted-foreground">
            {customer.branch.name} ·{" "}
            {format.dateTime(customer.createdAt, { dateStyle: "medium", timeZone })}
          </p>
        </div>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="grid content-start gap-4">
          <Section id="customer-card" title={t("card")}>
            {card === null ? (
              <p className="text-muted-foreground">{t("noCard")}</p>
            ) : (
              <div className="grid gap-3">
                <PassPreview
                  programName={card.programName}
                  stamps={card.stamps}
                  required={card.stampsRequired}
                  label={t("stampsLabel")}
                />
                <p className="sr-only">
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
                  <p className="flex gap-2 rounded-xl bg-accent-soft px-3 py-2 text-sm text-accent-soft-foreground">
                    <Cake aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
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
                      date: format.dateTime(card.walletRemovedAt, {
                        dateStyle: "medium",
                        timeZone,
                      }),
                    })}
                  </p>
                ) : null}
              </div>
            )}
          </Section>
          {card !== null && card.status !== "voided" ? (
            <Section id="customer-adjust" title={t("adjustTitle")}>
              <AdjustStampsForm cardId={card.id} />
            </Section>
          ) : null}
        </div>

        <div className="grid content-start gap-4">
          <CollapsibleSection id="customer-data" title={t("data")} className="p-4!">
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="text-muted-foreground">{t("email")}</dt>
              <dd className="break-all">{customer.email}</dd>
              <dt className="text-muted-foreground">{t("birthDate")}</dt>
              <dd>
                {customer.birthDate === null
                  ? "—"
                  : format.dateTime(new Date(`${customer.birthDate}T12:00:00Z`), {
                      dateStyle: "long",
                      timeZone: "UTC",
                    })}
              </dd>
              <dt className="text-muted-foreground">{t("privacy")}</dt>
              <dd>
                {t("privacyAccepted", {
                  date: format.dateTime(customer.privacyAcceptedAt, {
                    dateStyle: "medium",
                    timeZone,
                  }),
                  version: customer.privacyTextVersion,
                })}
              </dd>
              <dt className="text-muted-foreground">{t("marketing")}</dt>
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
          </CollapsibleSection>

          <Section id="customer-tags" title={t("tags")}>
            {tags.length === 0 ? (
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-muted-foreground">{t("noTags")}</p>
                <Button asChild variant="outline" size="sm">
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
        </div>

        <div className="grid content-start gap-4">
          <Fold id="customer-history" title={t("history")}>
            {recent.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <History aria-hidden="true" className="size-4" />
                {t("historyEmptyTitle")}
              </p>
            ) : (
              <ol className="grid gap-2">
                {recent.map((entry) => {
                  const Icon = historyIcon[entry.kind];
                  return (
                    <li key={entry.id} className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className={`flex size-8 shrink-0 items-center justify-center rounded-full ${
                          entry.kind === "redeem"
                            ? "bg-accent text-accent-foreground"
                            : entry.kind === "manual"
                              ? "bg-surface-elevated text-muted-foreground ring-1 ring-border"
                              : "bg-primary-soft text-primary-soft-foreground"
                        }`}
                      >
                        <Icon className="size-4" />
                      </span>
                      <div className="grid min-w-0 flex-1">
                        <span className="text-sm font-medium">
                          {t(`kinds.${entry.kind}`, {
                            delta: entry.delta,
                            count: Math.abs(entry.delta),
                          })}
                        </span>
                        {entry.reason === null ||
                        entry.reason === MANUAL_ADJUSTMENT_REASON ? null : (
                          <span className="truncate text-xs text-muted-foreground">
                            {entry.reason}
                          </span>
                        )}
                      </div>
                      <time
                        dateTime={entry.createdAt.toISOString()}
                        className="text-xs text-muted-foreground"
                      >
                        {format.dateTime(entry.createdAt, {
                          dateStyle: "short",
                          timeStyle: "short",
                          timeZone,
                        })}
                      </time>
                    </li>
                  );
                })}
              </ol>
            )}
          </Fold>
          {card !== null && card.status !== "voided" ? (
            <Fold id="customer-reissue" title={t("reissueTitle")}>
              <ReissuePass cardId={card.id} />
            </Fold>
          ) : null}
          <Fold id="customer-privacy" title={t("dataTitle")} tone="danger">
            <CustomerPrivacy
              customerId={customer.id}
              name={`${customer.firstName} ${customer.lastName}`}
            />
          </Fold>
        </div>
      </div>
    </div>
  );
}

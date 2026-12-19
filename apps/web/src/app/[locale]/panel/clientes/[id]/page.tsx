import { MANUAL_ADJUSTMENT_REASON } from "@fidelly/domain";
import { Avatar } from "@fidelly/ui/components/avatar";
import { Badge } from "@fidelly/ui/components/badge";
import { Button } from "@fidelly/ui/components/button";
import { Cake, Gift, History, QrCode, SlidersHorizontal, Stamp } from "lucide-react";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { AdjustStampsForm } from "@/components/customers/adjust-stamps-form";
import { CustomerPrivacy } from "@/components/customers/customer-privacy";
import { CustomerTags } from "@/components/customers/customer-tags";
import { ReissuePass } from "@/components/customers/reissue-pass";
import { BackLink } from "@/components/panel/back-link";
import { CollapsibleSection } from "@/components/panel/collapsible-section";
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
  tone = "default",
  className = "",
}: {
  readonly id: string;
  readonly title: string;
  readonly children: React.ReactNode;
  readonly tone?: "default" | "danger";
  readonly className?: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className={`${
        tone === "danger"
          ? "grid gap-3 rounded-2xl border-2 border-dashed border-destructive/40 p-5"
          : "grid gap-4 surface-card p-5"
      } ${className}`}
    >
      <h2 id={id} className="text-lg">
        {title}
      </h2>
      {children}
    </section>
  );
}

const historyIcon = { scan: Stamp, manual: SlidersHorizontal, redeem: Gift } as const;
const HISTORY_SHOWN = 10;

type HistoryEntry = NonNullable<Awaited<ReturnType<typeof loadCustomer>>>["history"][number];

/** Stamps, adjustments and redemptions, newest first, on a timeline. */
function HistoryList({
  entries,
  t,
  format,
  timeZone,
}: {
  readonly entries: readonly HistoryEntry[];
  readonly t: Awaited<ReturnType<typeof getTranslations<"customers.profile">>>;
  readonly format: Awaited<ReturnType<typeof getFormatter>>;
  readonly timeZone: string;
}) {
  return (
    <ol className="relative grid gap-1 before:absolute before:top-4 before:bottom-4 before:left-[1.1rem] before:w-px before:bg-border">
      {entries.map((entry) => {
        const Icon = historyIcon[entry.kind];
        return (
          <li
            key={entry.id}
            className="relative grid grid-cols-[2.25rem_1fr] gap-3 rounded-xl py-2 pr-2 sm:grid-cols-[2.25rem_1fr_auto] sm:items-center"
          >
            <span
              aria-hidden="true"
              className={`flex size-9 items-center justify-center rounded-full ring-4 ring-surface ${
                entry.kind === "redeem"
                  ? "bg-accent text-accent-foreground"
                  : entry.kind === "manual"
                    ? "bg-surface-elevated text-muted-foreground ring-border"
                    : "bg-primary-soft text-primary-soft-foreground"
              }`}
            >
              <Icon className="size-4" />
            </span>
            <div className="grid gap-0.5">
              <span className="font-medium">
                {t(`kinds.${entry.kind}`, {
                  delta: entry.delta,
                  count: Math.abs(entry.delta),
                })}
              </span>
              {entry.reason === null || entry.reason === MANUAL_ADJUSTMENT_REASON ? null : (
                <span className="text-sm text-muted-foreground">{entry.reason}</span>
              )}
            </div>
            <time
              dateTime={entry.createdAt.toISOString()}
              className="col-start-2 text-sm text-muted-foreground sm:col-start-3"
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
  );
}

/** The card as the customer sees it: stamps earned in butter on the brand violet. */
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
    <div className="grid gap-4 rounded-2xl bg-pass p-5 text-pass-foreground shadow-raised">
      <div className="flex items-start justify-between gap-3">
        <p className="font-heading text-lg font-extrabold">{programName}</p>
        <p className="text-right">
          <span className="block text-[0.65rem] font-bold tracking-wider text-pass-label uppercase">
            {label}
          </span>
          <span className="font-heading text-2xl font-extrabold tabular-nums">
            {stamps}/{required}
          </span>
        </p>
      </div>
      <ul aria-hidden="true" className="grid grid-cols-5 gap-2">
        {Array.from({ length: required }, (_, index) => (
          <li
            key={index}
            className={`flex aspect-square items-center justify-center rounded-full ${
              index < stamps
                ? "bg-pass-label text-accent-foreground"
                : "border-2 border-dashed border-pass-muted/60"
            }`}
          >
            {index < stamps ? <Stamp className="size-4" /> : null}
          </li>
        ))}
      </ul>
    </div>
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
      <header className="flex items-center gap-4">
        <Avatar name={`${customer.firstName} ${customer.lastName}`} size="lg" tone="primary" />
        <div className="grid min-w-0 gap-1">
          <h1 className="truncate text-2xl sm:text-4xl">
            {customer.firstName} {customer.lastName}
          </h1>
          <p className="text-muted-foreground">
            {customer.branch.name} ·{" "}
            {format.dateTime(customer.createdAt, { dateStyle: "medium", timeZone })}
          </p>
        </div>
      </header>

      {card?.status === "reward_available" ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-accent bg-accent-soft p-4 text-accent-soft-foreground">
          <Gift aria-hidden="true" className="size-6 shrink-0" />
          <p className="min-w-0 grow font-semibold text-pretty">{t("rewardReady")}</p>
          <Button asChild size="sm">
            <Link href={paths.scanner}>{t("openScanner")}</Link>
          </Button>
        </div>
      ) : null}

      {/* Phones: one column in counter order (card, shortcuts, history, the rest folded). */}
      <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="contents lg:sticky lg:top-8 lg:order-2 lg:grid lg:gap-6">
          <Section id="customer-card" title={t("card")} className="order-1 lg:order-none">
            {card === null ? (
              <p className="text-muted-foreground">{t("noCard")}</p>
            ) : (
              <div className="grid gap-4">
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
                  {card.cycle > 1 ? (
                    <Badge variant="outline">{t("completed", { count: card.cycle - 1 })}</Badge>
                  ) : null}
                  <Badge variant="outline">{t(`platform.${card.platform ?? "none"}`)}</Badge>
                </div>
                {card.birthdayBenefit !== null ? (
                  <p className="flex gap-2 rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent-soft-foreground">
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
            <>
              <nav aria-label={t("shortcuts")} className="order-2 grid grid-cols-2 gap-2 lg:hidden">
                <a
                  href="#customer-adjust"
                  className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-primary px-3 text-sm font-semibold text-primary-foreground shadow-card active:scale-[0.98]"
                >
                  <SlidersHorizontal aria-hidden="true" className="size-4" />
                  {t("adjustTitle")}
                </a>
                <a
                  href="#customer-reissue"
                  className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-border bg-surface px-3 text-sm font-semibold active:scale-[0.98]"
                >
                  <QrCode aria-hidden="true" className="size-4" />
                  {t("reissueTitle")}
                </a>
              </nav>
              <CollapsibleSection
                id="customer-adjust"
                title={t("adjustTitle")}
                className="order-4 lg:order-none"
              >
                <AdjustStampsForm cardId={card.id} />
              </CollapsibleSection>
              <CollapsibleSection
                id="customer-reissue"
                title={t("reissueTitle")}
                className="order-5 lg:order-none"
              >
                <p className="text-sm text-muted-foreground">{t("reissueBody")}</p>
                <ReissuePass cardId={card.id} />
              </CollapsibleSection>
            </>
          ) : null}
        </div>

        <div className="contents lg:order-1 lg:grid lg:gap-6">
          <CollapsibleSection
            id="customer-data"
            title={t("data")}
            className="order-7 lg:order-none"
          >
            <dl className="grid gap-1 sm:grid-cols-[auto_1fr] sm:gap-x-8 sm:gap-y-4">
              <dt className="mt-3 text-sm text-muted-foreground first:mt-0 sm:mt-0">
                {t("email")}
              </dt>
              <dd className="break-all">{customer.email}</dd>
              <dt className="mt-3 text-sm text-muted-foreground first:mt-0 sm:mt-0">
                {t("birthDate")}
              </dt>
              <dd>
                {customer.birthDate === null
                  ? "—"
                  : format.dateTime(new Date(`${customer.birthDate}T12:00:00Z`), {
                      dateStyle: "long",
                      timeZone: "UTC",
                    })}
              </dd>
              <dt className="mt-3 text-sm text-muted-foreground first:mt-0 sm:mt-0">
                {t("joined")}
              </dt>
              <dd>{format.dateTime(customer.createdAt, { dateStyle: "long", timeZone })}</dd>
              <dt className="mt-3 text-sm text-muted-foreground first:mt-0 sm:mt-0">
                {t("privacy")}
              </dt>
              <dd>
                {t("privacyAccepted", {
                  date: format.dateTime(customer.privacyAcceptedAt, {
                    dateStyle: "medium",
                    timeZone,
                  }),
                  version: customer.privacyTextVersion,
                })}
              </dd>
              <dt className="mt-3 text-sm text-muted-foreground first:mt-0 sm:mt-0">
                {t("marketing")}
              </dt>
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

          <Section id="customer-tags" title={t("tags")} className="order-6 lg:order-none">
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

          <Section id="customer-history" title={t("history")} className="order-3 lg:order-none">
            {customer.history.length === 0 ? (
              <EmptyState icon={History} title={t("historyEmptyTitle")}>
                {t("historyEmptyBody")}
              </EmptyState>
            ) : (
              <div className="grid gap-2">
                <HistoryList
                  entries={customer.history.slice(0, HISTORY_SHOWN)}
                  t={t}
                  format={format}
                  timeZone={timeZone}
                />
                {customer.history.length > HISTORY_SHOWN ? (
                  <details className="group grid gap-2">
                    <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-primary hover:bg-primary-soft/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none group-open:hidden [&::-webkit-details-marker]:hidden">
                      {t("historyMore", { count: customer.history.length - HISTORY_SHOWN })}
                    </summary>
                    <HistoryList
                      entries={customer.history.slice(HISTORY_SHOWN)}
                      t={t}
                      format={format}
                      timeZone={timeZone}
                    />
                  </details>
                ) : null}
              </div>
            )}
          </Section>
          <CollapsibleSection
            id="customer-privacy"
            title={t("dataTitle")}
            tone="danger"
            className="order-8 lg:order-none"
          >
            <CustomerPrivacy
              customerId={customer.id}
              name={`${customer.firstName} ${customer.lastName}`}
            />
          </CollapsibleSection>
        </div>
      </div>
    </div>
  );
}

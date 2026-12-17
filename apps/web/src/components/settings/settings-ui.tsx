import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { BackLink } from "@/components/panel/back-link";
import { PageHeader } from "@/components/panel/page-header";
import { paths } from "@/lib/paths";

/** A rounded tile holding a section's icon: soft violet, or Butter Yellow for rewards. */
export function IconTile({
  icon: Icon,
  tone = "violet",
  size = "md",
}: {
  readonly icon: LucideIcon;
  readonly tone?: "violet" | "butter";
  readonly size?: "md" | "lg";
}) {
  const colors =
    tone === "butter"
      ? "bg-accent-soft text-accent-soft-foreground ring-accent/40"
      : "bg-primary-soft text-primary ring-primary/15";
  const box =
    size === "lg" ? "size-12 rounded-2xl [&>svg]:size-6" : "size-10 rounded-xl [&>svg]:size-5";
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center ring-1 ring-inset ${colors} ${box}`}
    >
      <Icon />
    </span>
  );
}

/** Top of every Ajustes screen: back to Ajustes, the screen's icon, title and description. */
export function SettingsHeader({
  icon,
  title,
  description,
  backLabel,
  actions,
}: {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly description?: string;
  readonly backLabel: string;
  readonly actions?: ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <BackLink href={paths.settings}>{backLabel}</BackLink>
      <div className="flex items-start gap-4">
        <IconTile icon={icon} size="lg" />
        <div className="min-w-0 grow">
          <PageHeader title={title} description={description} actions={actions} />
        </div>
      </div>
    </div>
  );
}

/** One block of settings: a card with an icon, a title, an optional description and its form. */
export function SettingsCard({
  id,
  icon,
  tone,
  title,
  description,
  children,
}: {
  readonly id: string;
  readonly icon: LucideIcon;
  readonly tone?: "violet" | "butter";
  readonly title: string;
  readonly description?: string;
  readonly children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="grid gap-5 surface-card p-5 sm:p-6">
      <div className="flex items-start gap-3 border-b border-border pb-4">
        <IconTile icon={icon} tone={tone} />
        <div className="grid gap-0.5">
          <h2 id={`${id}-title`} className="text-lg font-bold">
            {title}
          </h2>
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

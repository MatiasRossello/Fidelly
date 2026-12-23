import type { BusinessStatus } from "@fidelly/domain";
import { CircleCheck, Clock, PauseCircle } from "lucide-react";
import { useTranslations } from "next-intl";

/** Pending, active or suspended, with an icon so it does not depend on colour alone. */
export function BusinessStatusBadge({ status }: { readonly status: BusinessStatus }) {
  const t = useTranslations("admin.status");
  const Icon = { pending: Clock, active: CircleCheck, suspended: PauseCircle }[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        status !== "suspended"
          ? "bg-primary-soft text-primary-soft-foreground"
          : "bg-destructive/10 text-destructive"
      }`}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {t(status)}
    </span>
  );
}

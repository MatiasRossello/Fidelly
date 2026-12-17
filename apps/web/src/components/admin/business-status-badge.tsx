import type { BusinessStatus } from "@fidelly/domain";
import { CircleCheck, PauseCircle } from "lucide-react";
import { useTranslations } from "next-intl";

/** Active or suspended, with an icon so it does not depend on colour alone. */
export function BusinessStatusBadge({ status }: { readonly status: BusinessStatus }) {
  const t = useTranslations("admin.status");
  const Icon = status === "active" ? CircleCheck : PauseCircle;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        status === "active"
          ? "bg-primary-soft text-primary-soft-foreground"
          : "bg-destructive/10 text-destructive"
      }`}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {t(status)}
    </span>
  );
}

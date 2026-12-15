import type { ProgramStatus } from "@fidelly/domain";
import { Badge } from "@fidelly/ui/components/badge";
import { useTranslations } from "next-intl";

const variants = { draft: "secondary", active: "default", archived: "outline" } as const;

export function StatusBadge({ status }: { readonly status: ProgramStatus }) {
  const t = useTranslations("programs.status");
  return <Badge variant={variants[status]}>{t(status)}</Badge>;
}

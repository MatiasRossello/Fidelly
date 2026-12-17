"use client";

import { Button } from "@fidelly/ui/components/button";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

export function PrintButton({ icon }: { readonly icon?: ReactNode }) {
  const t = useTranslations("branches.signup");
  return (
    <Button
      type="button"
      size="lg"
      className="print:hidden"
      onClick={() => {
        window.print();
      }}
    >
      {icon}
      {t("printNow")}
    </Button>
  );
}

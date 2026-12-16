"use client";

import { Button } from "@fidelly/ui/components/button";
import { useTranslations } from "next-intl";

export function PrintButton() {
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
      {t("printNow")}
    </Button>
  );
}

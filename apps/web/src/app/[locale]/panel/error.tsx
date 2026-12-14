"use client";

import { Button } from "@fidelly/ui/components/button";
import { CircleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/panel/empty-state";

/** Error state for every panel section: no internals, one way to retry. */
export default function PanelError({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("state");
  return (
    <div role="alert">
      <EmptyState
        icon={CircleAlert}
        title={t("errorTitle")}
        action={
          <Button
            type="button"
            onClick={() => {
              reset();
            }}
          >
            {t("retry")}
          </Button>
        }
      >
        {t("errorBody")}
      </EmptyState>
    </div>
  );
}

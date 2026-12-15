"use client";

import { Button } from "@fidelly/ui/components/button";
import { CircleAlert } from "lucide-react";
import * as Sentry from "@sentry/nextjs";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { EmptyState } from "@/components/panel/empty-state";

/** Error state for every panel section: no internals, one way to retry. */
export default function PanelError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("state");
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);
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

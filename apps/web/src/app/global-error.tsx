"use client";

import "@fidelly/ui/globals.css";
import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import messages from "../../messages/es.json";

/**
 * Last-resort boundary when the root layout itself fails: no providers are available here, so
 * the text comes straight from the default-locale messages.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="es">
      <body className="flex min-h-dvh items-center justify-center bg-background p-6 text-foreground">
        <main role="alert" className="grid max-w-md gap-4 text-center">
          <h1 className="text-2xl">{messages.state.errorTitle}</h1>
          <p className="text-muted-foreground">{messages.state.errorBody}</p>
          <button
            type="button"
            onClick={() => {
              reset();
            }}
            className="mx-auto min-h-11 rounded-lg bg-primary px-5 font-medium text-primary-foreground"
          >
            {messages.state.retry}
          </button>
        </main>
      </body>
    </html>
  );
}

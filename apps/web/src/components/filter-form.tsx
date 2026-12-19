"use client";

import { useEffect, useRef, useTransition, type ComponentProps } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";

type FormProps = Omit<ComponentProps<"form">, "method" | "action" | "onSubmit">;

/**
 * A GET filter form that updates only the results: it swaps the query string in place
 * (client navigation, no reload, no jump to the top) and dims the results while they load.
 * Without JavaScript it is still a plain GET form.
 */
export function FilterForm({
  resultsId,
  children,
  ...props
}: FormProps & {
  /** The id of the element with the results, marked aria-busy while they load. */
  readonly resultsId: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    document.getElementById(resultsId)?.setAttribute("aria-busy", pending ? "true" : "false");
  }, [pending, resultsId]);

  return (
    <form
      ref={formRef}
      method="get"
      {...props}
      onSubmit={(event) => {
        event.preventDefault();
        const params = new URLSearchParams();
        for (const [key, value] of new FormData(event.currentTarget)) {
          if (typeof value === "string" && value.trim() !== "") params.append(key, value.trim());
        }
        const query = params.toString();
        startTransition(() => {
          router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
        });
      }}
    >
      {children}
    </form>
  );
}

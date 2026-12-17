"use client";

import { Button } from "@fidelly/ui/components/button";
import { LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";

/**
 * Submit button of a plain GET form (filters): from the submit until the next page arrives it
 * shows a spinner and is marked busy, so a slow connection does not look frozen.
 */
export function PendingSubmit({
  icon,
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, "type"> & { readonly icon?: ReactNode }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const start = () => {
      setPending(true);
    };
    // Coming back with the browser's back button restores the page from its cache.
    const reset = () => {
      setPending(false);
    };
    form.addEventListener("submit", start);
    window.addEventListener("pageshow", reset);
    return () => {
      form.removeEventListener("submit", start);
      window.removeEventListener("pageshow", reset);
    };
  }, []);
  return (
    <Button ref={ref} type="submit" aria-busy={pending || undefined} {...props}>
      {pending ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : icon}
      {children}
    </Button>
  );
}

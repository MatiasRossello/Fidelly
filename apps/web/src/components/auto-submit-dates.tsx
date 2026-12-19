"use client";

import { useEffect, useRef } from "react";

/**
 * Sends its GET form when one of the form's date fields gets a full date, so date filters
 * apply alone like the drop-down ones. Renders nothing.
 */
export function AutoSubmitDates() {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = marker.current?.closest("form");
    if (!form) return;
    const onChange = (event: Event) => {
      const target = event.target;
      if (target instanceof HTMLInputElement && target.type === "date" && target.validity.valid) {
        form.requestSubmit();
      }
    };
    form.addEventListener("change", onChange);
    return () => {
      form.removeEventListener("change", onChange);
    };
  }, []);
  return <span ref={marker} hidden />;
}

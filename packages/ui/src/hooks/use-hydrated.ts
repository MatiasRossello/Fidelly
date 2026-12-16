"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * false on the server and during hydration, true from the render right after it.
 *
 * The strict CSP (CLAUDE.md §6.6) blocks `style` attributes in server-rendered HTML, but not
 * styles React sets through the CSSOM once the page runs. Components that need inline styles
 * pass them only when this is true.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

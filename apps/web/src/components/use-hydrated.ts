"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => undefined;

/**
 * True only in the browser after hydration. Elements that need inline styles (owner-chosen
 * colours, the map) render then: React applies styles through CSSOM, which the strict CSP
 * allows, while server-rendered style attributes would be blocked (CLAUDE.md §6.6).
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

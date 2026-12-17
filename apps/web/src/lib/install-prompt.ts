"use client";

import { useSyncExternalStore } from "react";

/** The browser's install offer (Chrome and Edge); not yet in the DOM typings. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: "accepted" | "dismissed" }>;
}

export type InstallState = "standalone" | "installed" | "available" | "manual";

let offer: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => {
  listeners.forEach((listener) => {
    listener();
  });
};

// Registered when the panel loads, not when the settings page mounts: the browser fires the offer
// once, early, and only then.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    offer = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    offer = null;
    installed = true;
    notify();
  });
}

function snapshot(): InstallState {
  if (window.matchMedia("(display-mode: standalone)").matches) return "standalone";
  if (installed) return "installed";
  return offer ? "available" : "manual";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Where the panel stands as an installable app, and the browser's prompt when it offers one. */
export function useInstallPrompt() {
  const state = useSyncExternalStore(subscribe, snapshot, () => "manual" as const);
  const install = async () => {
    if (!offer) return;
    const current = offer;
    await current.prompt();
    const { outcome } = await current.userChoice;
    if (outcome === "accepted") installed = true;
    offer = null;
    notify();
  };
  return { state, install };
}

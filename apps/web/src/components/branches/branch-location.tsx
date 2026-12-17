"use client";

import {
  geocodeQuerySchema,
  locateBranchPin,
  suggestBranchLocation,
  type Coordinates,
  type GeocodeQuery,
} from "@fidelly/domain";
import { GeorefGeocoder } from "@fidelly/geo";
import { Badge } from "@fidelly/ui/components/badge";
import { Button } from "@fidelly/ui/components/button";
import { Lock, MapPinCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { FormMessage } from "@/components/form";
import { PinMap, type PlacedPin } from "./pin-map";

/** Pause after the last keystroke before looking the address up. */
const TYPING_PAUSE_MS = 1200;
/**
 * After the owner moves the pin, changes to the address (the town filled in from the pin) do not
 * move the pin back for this long: without it the pin and the address would chase each other.
 */
const PIN_PRIORITY_MS = 2000;
/**
 * Georef is called from the owner's browser (ADR 0006): its CDN refuses many data-center
 * addresses, the server's among them. It needs no key and answers with open CORS.
 */
const geocoder = new GeorefGeocoder();

export interface BranchLocationState {
  readonly pin: PlacedPin | null;
  readonly confirmed: boolean;
}

/**
 * Location of a branch inside its form (CLAUDE.md §2.6):
 * - the pin is looked up from the address while the owner types (Georef from the browser, most
 *   precise first);
 * - the owner can move it on the map, and an empty "Ciudad" is filled in from where it lands;
 * - "Confirmar ubicación" fixes the pin; editing the address frees it again.
 */
export function useBranchLocation(initial: Coordinates | null) {
  const [state, setState] = useState<BranchLocationState>({
    pin: initial ? { coordinates: initial, source: "saved" } : null,
    confirmed: initial !== null,
  });
  return {
    state,
    setPin: (pin: PlacedPin) => {
      setState({ pin, confirmed: false });
    },
    confirm: () => {
      setState((current) => ({ ...current, confirmed: current.pin !== null }));
    },
    /** The address changed: a confirmed pin no longer applies to it. */
    release: () => {
      setState((current) => (current.confirmed ? { ...current, confirmed: false } : current));
    },
    /** What the form saves: the pin only once the owner confirmed it. */
    confirmedPin: state.confirmed && state.pin ? state.pin.coordinates : null,
  };
}

export function BranchLocation({
  query,
  edited,
  location,
  onCityFound,
  nearby,
}: {
  /** The nearby notice is on: only then the owner confirms the pin and it is saved. */
  readonly nearby: boolean;
  /** The address as typed so far. */
  readonly query: GeocodeQuery;
  /** Whether to look the address up: true once the owner typed in it (or there is no pin). */
  readonly edited: boolean;
  readonly location: ReturnType<typeof useBranchLocation>;
  readonly onCityFound: (city: string) => void;
}) {
  const t = useTranslations("branches.map");
  const [notice, setNotice] = useState<"searching" | "found" | "notFound" | "unavailable" | null>(
    null,
  );
  const pinMovedAt = useRef(0);
  const lookupStartedAt = useRef(0);
  const { state } = location;

  const suggest = async (address: GeocodeQuery) => {
    const startedAt = Date.now();
    lookupStartedAt.current = startedAt;
    setNotice("searching");
    const result = await suggestBranchLocation({ geocoder }, { address });
    // A newer lookup started, or the owner placed the pin by hand meanwhile: theirs wins.
    if (lookupStartedAt.current !== startedAt || pinMovedAt.current > startedAt) return;
    if (!result.ok) {
      setNotice("unavailable");
    } else if (result.value) {
      location.setPin({ coordinates: result.value, source: "address" });
      setNotice("found");
    } else {
      setNotice("notFound");
    }
  };
  const locateTown = async (coordinates: Coordinates) => {
    const result = await locateBranchPin({ geocoder }, { coordinates });
    if (!result.ok || !result.value) return;
    pinMovedAt.current = Date.now();
    onCityFound(result.value);
  };

  const { street, number, city, province } = query;
  useEffect(() => {
    if (!edited) return;
    if (Date.now() - pinMovedAt.current < PIN_PRIORITY_MS) return;
    const parsed = geocodeQuerySchema.safeParse({ street, number, city, province });
    if (!parsed.success) return;
    const timer = window.setTimeout(() => {
      void suggest(parsed.data);
    }, TYPING_PAUSE_MS);
    return () => {
      window.clearTimeout(timer);
    };
    // Only the address triggers a lookup; `suggest` reads the latest state through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edited, street, number, city, province]);

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-medium">{t("title")}</p>
        {nearby ? (
          <Badge variant={state.confirmed ? "default" : "secondary"}>
            {state.confirmed ? <Lock aria-hidden="true" /> : null}
            {state.confirmed ? t("confirmed") : t("unconfirmed")}
          </Badge>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground">{nearby ? t("intro") : t("previewIntro")}</p>
      <div aria-live="polite" className="grid gap-2">
        {state.pin === null && notice === null ? (
          <p className="text-sm text-muted-foreground">{t("waiting")}</p>
        ) : null}
        {notice === "searching" ? (
          <p className="text-sm text-muted-foreground">{t("searching")}</p>
        ) : null}
        {nearby && notice === "found" && !state.confirmed ? (
          <FormMessage tone="info">{t("found")}</FormMessage>
        ) : null}
        {nearby && notice === "notFound" ? (
          <FormMessage tone="warning">{t("notFound")}</FormMessage>
        ) : null}
        {nearby && notice === "unavailable" ? (
          <FormMessage tone="warning">{t("unavailable")}</FormMessage>
        ) : null}
      </div>
      <PinMap
        pin={state.pin}
        locked={state.confirmed}
        onPick={(coordinates) => {
          pinMovedAt.current = Date.now();
          location.setPin({ coordinates, source: "owner" });
          if (city.trim() === "") void locateTown(coordinates);
        }}
      />
      {!nearby ? null : state.confirmed ? (
        <p className="text-sm text-muted-foreground">{t("lockedHint")}</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{t("hint")}</p>
          <Button
            type="button"
            variant="secondary"
            className="w-fit"
            disabled={state.pin === null}
            onClick={location.confirm}
          >
            <MapPinCheck aria-hidden="true" />
            {t("confirm")}
          </Button>
        </>
      )}
    </div>
  );
}

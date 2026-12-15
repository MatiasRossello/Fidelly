"use client";

import { coordinatesSchema, type Address, type Coordinates } from "@fidelly/domain";
import { Badge } from "@fidelly/ui/components/badge";
import { Button } from "@fidelly/ui/components/button";
import { Input } from "@fidelly/ui/components/input";
import { Label } from "@fidelly/ui/components/label";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { FormMessage, useActionErrors } from "@/components/form";
import { useRouter } from "@/i18n/navigation";
import { useHydrated } from "@/components/use-hydrated";
import {
  confirmBranchLocationAction,
  suggestBranchLocationAction,
} from "@/server/actions/branches";

/** OpenFreeMap: free vector tiles, no key, commercial use allowed (ADR 0006). */
const MAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";
const WORKER_URL = "/vendor/maplibre-gl-worker.mjs";
/** Whole country when there is no pin yet. */
const ARGENTINA: Coordinates = { latitude: -38.4, longitude: -63.6 };

const round = (value: number) => Math.round(value * 1e6) / 1e6;

/**
 * Branch pin: suggested from the address (Georef), adjusted by dragging the pin or typing the
 * coordinates (keyboard alternative), then confirmed by the owner (CLAUDE.md §2.6).
 */
export function LocationMap({
  branchId,
  address,
  confirmed,
}: {
  readonly branchId: string;
  readonly address: Address;
  readonly confirmed: Coordinates | null;
}) {
  const t = useTranslations("branches.map");
  const router = useRouter();
  const hydrated = useHydrated();
  const latId = useId();
  const lngId = useId();
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const [pin, setPin] = useState<Coordinates | null>(confirmed);
  const [lat, setLat] = useState(confirmed ? String(confirmed.latitude) : "");
  const [lng, setLng] = useState(confirmed ? String(confirmed.longitude) : "");
  const [notice, setNotice] = useState<string | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const isConfirmed =
    confirmed !== null &&
    pin !== null &&
    pin.latitude === confirmed.latitude &&
    pin.longitude === confirmed.longitude;

  const confirm = useAction(confirmBranchLocationAction, {
    onSuccess: () => {
      router.refresh();
    },
  });
  const suggest = useAction(suggestBranchLocationAction, {
    onSuccess: ({ data }) => {
      if (data.coordinates) {
        placePin(data.coordinates, 16);
        setNotice(t("found"));
      } else {
        setNotice(t("notFound"));
      }
    },
  });
  const { formError: confirmError } = useActionErrors(confirm.result);
  const { formError: suggestError } = useActionErrors(suggest.result);

  function placePin(next: Coordinates, zoom?: number) {
    const rounded = { latitude: round(next.latitude), longitude: round(next.longitude) };
    setPin(rounded);
    setLat(String(rounded.latitude));
    setLng(String(rounded.longitude));
    marker.current?.setLngLat([rounded.longitude, rounded.latitude]);
    if (zoom !== undefined) {
      map.current?.flyTo({ center: [rounded.longitude, rounded.latitude], zoom });
    }
  }

  // The map is created once in the browser; maplibre is loaded on demand (large bundle).
  useEffect(() => {
    if (!hydrated || !container.current) return;
    let cancelled = false;
    const element = container.current;
    void import("maplibre-gl")
      .then(({ Map, Marker, NavigationControl, setWorkerUrl }) => {
        if (cancelled) return;
        setWorkerUrl(WORKER_URL);
        const start = confirmed ?? ARGENTINA;
        const instance = new Map({
          container: element,
          style: MAP_STYLE,
          center: [start.longitude, start.latitude],
          zoom: confirmed ? 16 : 3,
          locale: {
            "Map.Title": t("mapTitle"),
            "Marker.Title": t("markerTitle"),
            "NavigationControl.ZoomIn": t("zoomIn"),
            "NavigationControl.ZoomOut": t("zoomOut"),
            "NavigationControl.ResetBearing": t("resetBearing"),
            "AttributionControl.ToggleAttribution": t("attribution"),
          },
        });
        instance.addControl(new NavigationControl({ showCompass: false }));
        const pinMarker = new Marker({ draggable: true, color: "#603BC2" }).setLngLat([
          start.longitude,
          start.latitude,
        ]);
        if (confirmed) pinMarker.addTo(instance);
        pinMarker.on("dragend", () => {
          const position = pinMarker.getLngLat();
          placePin({ latitude: position.lat, longitude: position.lng });
        });
        instance.on("click", (event) => {
          pinMarker.addTo(instance);
          placePin({ latitude: event.lngLat.lat, longitude: event.lngLat.lng });
        });
        map.current = instance;
        marker.current = pinMarker;
      })
      .catch(() => {
        setMapFailed(true);
      });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
    // Created once per branch; later pin changes go through placePin.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, branchId]);

  const typed = coordinatesSchema.safeParse({ latitude: Number(lat), longitude: Number(lng) });
  const typedValid = lat.trim() !== "" && lng.trim() !== "" && typed.success;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Badge variant={isConfirmed ? "default" : "secondary"}>
          {isConfirmed ? t("confirmed") : t("unconfirmed")}
        </Badge>
        <Button
          type="button"
          variant="outline"
          disabled={suggest.isPending}
          onClick={() => {
            setNotice(null);
            suggest.execute({ address });
          }}
        >
          {t("search")}
        </Button>
      </div>
      <div aria-live="polite" className="grid gap-2">
        {notice ? <FormMessage tone="info">{notice}</FormMessage> : null}
        {suggestError ? <FormMessage tone="error">{suggestError}</FormMessage> : null}
        {mapFailed ? <FormMessage tone="error">{t("mapFailed")}</FormMessage> : null}
      </div>
      <div
        ref={container}
        className="h-80 w-full overflow-hidden rounded-xl border border-border bg-surface-elevated"
      />
      <p className="text-sm text-muted-foreground">{t("hint")}</p>
      <fieldset className="grid gap-3">
        <legend className="mb-1 font-medium">{t("coordinatesTitle")}</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor={latId}>{t("latitude")}</Label>
            <Input
              id={latId}
              inputMode="decimal"
              value={lat}
              onChange={(event) => {
                setLat(event.target.value);
              }}
              className="h-11 text-base"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={lngId}>{t("longitude")}</Label>
            <Input
              id={lngId}
              inputMode="decimal"
              value={lng}
              onChange={(event) => {
                setLng(event.target.value);
              }}
              className="h-11 text-base"
            />
          </div>
        </div>
        {lat.trim() !== "" && lng.trim() !== "" && !typed.success ? (
          <p className="text-sm font-medium text-destructive">{t("outOfRange")}</p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!typedValid}
            onClick={() => {
              if (!typed.success) return;
              if (map.current && marker.current) marker.current.addTo(map.current);
              placePin(typed.data, 16);
            }}
          >
            {t("showOnMap")}
          </Button>
          <Button
            type="button"
            disabled={!typedValid || confirm.isPending}
            onClick={() => {
              if (!typed.success) return;
              placePin(typed.data);
              confirm.execute({ branchId, coordinates: typed.data });
            }}
          >
            {t("confirm")}
          </Button>
        </div>
      </fieldset>
      <div aria-live="polite">
        {confirmError ? <FormMessage tone="error">{confirmError}</FormMessage> : null}
        {confirm.hasSucceeded && isConfirmed ? (
          <FormMessage tone="success">{t("confirmedMessage")}</FormMessage>
        ) : null}
      </div>
    </div>
  );
}

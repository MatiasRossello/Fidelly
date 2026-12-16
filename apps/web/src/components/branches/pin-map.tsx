"use client";

import { SERVICE_REGION, type Coordinates } from "@fidelly/domain";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { FormMessage } from "@/components/form";
import { createMap, MARKER_COLOR, useMapLabels } from "@/components/maps/maplibre";
import { useHydrated } from "@/components/use-hydrated";

/** Where the pin came from: the address lookup and saved pins recentre the map, a drag does not. */
export type PinSource = "address" | "saved" | "owner";

export interface PlacedPin {
  readonly coordinates: Coordinates;
  readonly source: PinSource;
}

const STREET_ZOOM = 16;
const REGION_ZOOM = 11;

const round = (value: number) => Math.round(value * 1e6) / 1e6;

/**
 * Map with the branch pin. While `locked` is false the owner moves the pin by dragging it or by
 * clicking the map (the single-pointer alternative to dragging, WCAG 2.5.7); once the location
 * is confirmed the pin stays fixed.
 */
export function PinMap({
  pin,
  locked,
  onPick,
}: {
  readonly pin: PlacedPin | null;
  readonly locked: boolean;
  readonly onPick: (coordinates: Coordinates) => void;
}) {
  const t = useTranslations("branches.map");
  const labels = useMapLabels();
  const hydrated = useHydrated();
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const [failed, setFailed] = useState(false);
  // The map's handlers outlive renders: they read the latest values from refs.
  const lockedRef = useRef(locked);
  const onPickRef = useRef(onPick);
  useEffect(() => {
    lockedRef.current = locked;
    onPickRef.current = onPick;
  });

  useEffect(() => {
    if (!hydrated || !container.current) return;
    let cancelled = false;
    const element = container.current;
    const start = pin?.coordinates ?? SERVICE_REGION.center;
    void createMap(element, { center: start, zoom: pin ? STREET_ZOOM : REGION_ZOOM, labels })
      .then(({ maplibre, map: instance }) => {
        if (cancelled) {
          instance.remove();
          return;
        }
        const pinMarker = new maplibre.Marker({
          draggable: !lockedRef.current,
          color: MARKER_COLOR,
        });
        pinMarker.setLngLat([start.longitude, start.latitude]);
        if (pin) pinMarker.addTo(instance);
        const pick = (latitude: number, longitude: number) => {
          onPickRef.current({ latitude: round(latitude), longitude: round(longitude) });
        };
        pinMarker.on("dragend", () => {
          const position = pinMarker.getLngLat();
          pick(position.lat, position.lng);
        });
        instance.on("click", (event) => {
          if (lockedRef.current) return;
          pinMarker.setLngLat(event.lngLat).addTo(instance);
          pick(event.lngLat.lat, event.lngLat.lng);
        });
        map.current = instance;
        marker.current = pinMarker;
      })
      .catch(() => {
        setFailed(true);
      });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
    // Created once; later pin and lock changes go through the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  useEffect(() => {
    const instance = map.current;
    const pinMarker = marker.current;
    if (!instance || !pinMarker) return;
    if (!pin) {
      pinMarker.remove();
      return;
    }
    const { latitude, longitude } = pin.coordinates;
    pinMarker.setLngLat([longitude, latitude]).addTo(instance);
    if (pin.source !== "owner") {
      instance.flyTo({ center: [longitude, latitude], zoom: STREET_ZOOM });
    }
  }, [pin]);

  useEffect(() => {
    marker.current?.setDraggable(!locked);
  }, [locked]);

  return (
    <div className="grid gap-2">
      <div
        ref={container}
        className="h-72 w-full overflow-hidden rounded-xl border border-border bg-surface-elevated sm:h-80"
      />
      {failed ? <FormMessage tone="info">{t("mapFailed")}</FormMessage> : null}
    </div>
  );
}

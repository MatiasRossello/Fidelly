"use client";

import type { Coordinates } from "@fidelly/domain";
import type * as MapLibreModule from "maplibre-gl";
import type { Map as MapLibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useTranslations } from "next-intl";

/** OpenFreeMap: free vector tiles, no key, commercial use allowed (ADR 0006). */
const MAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";
const WORKER_URL = "/vendor/maplibre-gl-worker.mjs";
/**
 * MapLibre paints markers with a color value, not a CSS class: Fidelly Violet, the light
 * `primary` token (CLAUDE.md §7), visible on the light map style in both themes.
 */
export const MARKER_COLOR = "#603BC2";

export type MapLibre = typeof MapLibreModule;

/** Translated texts of MapLibre's own controls (zoom buttons, credits). */
export function useMapLabels(): Record<string, string> {
  const t = useTranslations("branches.map");
  return {
    "Map.Title": t("mapTitle"),
    "Marker.Title": t("markerTitle"),
    "NavigationControl.ZoomIn": t("zoomIn"),
    "NavigationControl.ZoomOut": t("zoomOut"),
    "NavigationControl.ResetBearing": t("resetBearing"),
    "AttributionControl.ToggleAttribution": t("attribution"),
  };
}

/** Loads MapLibre on demand (large bundle) and creates a map with zoom buttons. */
export async function createMap(
  element: HTMLElement,
  options: {
    readonly center: Coordinates;
    readonly zoom: number;
    readonly labels: Record<string, string>;
  },
): Promise<{ maplibre: MapLibre; map: MapLibreMap }> {
  const maplibre = await import("maplibre-gl");
  maplibre.setWorkerUrl(WORKER_URL);
  const map = new maplibre.Map({
    container: element,
    style: MAP_STYLE,
    center: [options.center.longitude, options.center.latitude],
    zoom: options.zoom,
    locale: options.labels,
  });
  map.addControl(new maplibre.NavigationControl({ showCompass: false }));
  return { maplibre, map };
}

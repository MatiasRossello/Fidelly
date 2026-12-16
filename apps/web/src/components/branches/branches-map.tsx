"use client";

import { coordinatesSchema } from "@fidelly/domain";
import type { Map as MapLibreMap } from "maplibre-gl";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { FormMessage } from "@/components/form";
import { createMap, MARKER_COLOR, useMapLabels } from "@/components/maps/maplibre";
import { useHydrated } from "@/components/use-hydrated";

export interface BranchOnMap {
  readonly id: string;
  readonly name: string;
  readonly address: string;
  readonly latitude: number;
  readonly longitude: number;
}

/** Zoom for a single branch: fitting one point alone would zoom in to the maximum. */
const SINGLE_ZOOM = 15;
const FIT_PADDING = 48;

/** A point the map can show: a number, not (0, 0), inside Argentina. */
function isPlaceable(branch: BranchOnMap): boolean {
  if (branch.latitude === 0 && branch.longitude === 0) return false;
  return coordinatesSchema.safeParse(branch).success;
}

/**
 * Every branch with a confirmed pin on one map, with its name and address in a popup, zoomed to
 * fit them all. The list next to it is the accessible way to reach each branch; the map adds
 * the overview.
 */
export function BranchesMap({ branches }: { readonly branches: readonly BranchOnMap[] }) {
  const t = useTranslations("branches.overview");
  const labels = useMapLabels();
  const hydrated = useHydrated();
  const container = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const placed = branches.filter(isPlaceable);
  const first = placed[0];

  useEffect(() => {
    if (!hydrated || !container.current || !first) return;
    let cancelled = false;
    let instance: MapLibreMap | null = null;
    void createMap(container.current, { center: first, zoom: SINGLE_ZOOM, labels })
      .then(({ maplibre, map }) => {
        if (cancelled) {
          map.remove();
          return;
        }
        instance = map;
        const bounds = new maplibre.LngLatBounds();
        for (const branch of placed) {
          // Text nodes only: names come from the owner, never parsed as HTML.
          const content = document.createElement("div");
          const title = document.createElement("strong");
          title.textContent = branch.name;
          const address = document.createElement("p");
          address.textContent = branch.address;
          content.append(title, address);
          new maplibre.Marker({ color: MARKER_COLOR })
            .setLngLat([branch.longitude, branch.latitude])
            .setPopup(new maplibre.Popup({ offset: 24 }).setDOMContent(content))
            .addTo(map);
          bounds.extend([branch.longitude, branch.latitude]);
        }
        if (placed.length > 1) map.fitBounds(bounds, { padding: FIT_PADDING, animate: false });
      })
      .catch(() => {
        setFailed(true);
      });
    return () => {
      cancelled = true;
      instance?.remove();
    };
    // The branch list comes from the server render; a new list is a new page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  if (!first) return null;
  return (
    <section aria-labelledby="branches-map-title" className="grid gap-2">
      <h2 id="branches-map-title" className="text-xl">
        {t("title")}
      </h2>
      <div
        ref={container}
        className="h-72 w-full overflow-hidden rounded-2xl border border-border bg-surface-elevated"
      />
      {placed.length < branches.length ? (
        <p className="text-sm text-muted-foreground">{t("missing")}</p>
      ) : null}
      {failed ? <FormMessage tone="info">{t("failed")}</FormMessage> : null}
    </section>
  );
}

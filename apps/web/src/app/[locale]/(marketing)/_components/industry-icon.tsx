import { Coffee, IceCreamCone, Scissors, Store, type LucideIcon } from "lucide-react";

import type { Industry } from "@/lib/industries";

/** Stamp and badge icon of each business type. */
export const industryIcons: Record<Industry, LucideIcon> = {
  cafeterias: Coffee,
  "peluquerias-y-barberias": Scissors,
  "restaurantes-y-heladerias": IceCreamCone,
  "tiendas-y-lavaderos": Store,
};

export function IndustryIcon({ industry, className }: { industry: Industry; className?: string }) {
  const Icon = industryIcons[industry];
  return <Icon className={className} aria-hidden="true" />;
}

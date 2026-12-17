"use client";

import type { StampIcon as StampIconKey } from "@fidelly/domain";
import { useHydrated } from "@/components/use-hydrated";
import { StampIcon } from "./stamp-icon";

/**
 * A small card in the program's colours with its stamp icon, for the programs list. The colour
 * goes in once hydrated (strict CSP, see useHydrated); until then, the soft violet.
 */
export function ProgramSwatch({
  backgroundColor,
  icon,
}: {
  readonly backgroundColor: string;
  readonly icon: StampIconKey;
}) {
  const hydrated = useHydrated();
  return (
    <span
      aria-hidden="true"
      className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary-soft shadow-sm ring-1 ring-black/5"
      style={hydrated ? { backgroundColor } : undefined}
    >
      <span className="flex size-10 items-center justify-center rounded-full bg-white/90">
        <StampIcon icon={icon} className="size-7" />
      </span>
    </span>
  );
}

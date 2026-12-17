import {
  ChartSkeleton,
  FilterBarSkeleton,
  HeaderSkeleton,
  LoadingFrame,
  StatTilesSkeleton,
} from "@/components/panel/skeletons";

/** Resumen, and any panel page without a loading state of its own. */
export default function PanelLoading() {
  return (
    <LoadingFrame>
      <HeaderSkeleton />
      <FilterBarSkeleton fields={2} />
      <StatTilesSkeleton />
      <ChartSkeleton />
    </LoadingFrame>
  );
}

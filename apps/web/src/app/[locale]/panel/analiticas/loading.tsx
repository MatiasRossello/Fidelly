import {
  ChartSkeleton,
  FilterBarSkeleton,
  HeaderSkeleton,
  LoadingFrame,
} from "@/components/panel/skeletons";

/** Analíticas: filters, the main chart and the two smaller ones. */
export default function InsightsLoading() {
  return (
    <LoadingFrame>
      <HeaderSkeleton />
      <FilterBarSkeleton fields={2} />
      <ChartSkeleton height="h-72" />
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartSkeleton height="h-48" />
        <ChartSkeleton height="h-48" />
      </div>
    </LoadingFrame>
  );
}

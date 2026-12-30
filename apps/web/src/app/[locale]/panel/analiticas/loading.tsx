import { Skeleton } from "@fidelly/ui/components/skeleton";
import {
  CardSkeleton,
  ChartSkeleton,
  HeaderSkeleton,
  LoadingFrame,
} from "@/components/panel/skeletons";

/** Analíticas: the three numbers, the main chart and the busiest day and hour. */
export default function InsightsLoading() {
  return (
    <LoadingFrame>
      <HeaderSkeleton actions={1} />
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {Array.from({ length: 3 }, (_, index) => (
          <CardSkeleton key={index} className="grid gap-3">
            <Skeleton className="h-3.5 w-3/4" />
            <Skeleton className="h-10 w-1/2" />
          </CardSkeleton>
        ))}
      </div>
      <ChartSkeleton height="h-64" />
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartSkeleton height="h-44" />
        <ChartSkeleton height="h-44" />
      </div>
    </LoadingFrame>
  );
}

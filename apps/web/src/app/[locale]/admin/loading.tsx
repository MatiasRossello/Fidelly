import {
  HeaderSkeleton,
  LoadingFrame,
  StatTilesSkeleton,
  TableSkeleton,
} from "@/components/panel/skeletons";

/** Any superadmin page while its data arrives. */
export default function AdminLoading() {
  return (
    <LoadingFrame>
      <HeaderSkeleton />
      <StatTilesSkeleton />
      <TableSkeleton rows={6} />
    </LoadingFrame>
  );
}

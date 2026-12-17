import {
  FilterBarSkeleton,
  HeaderSkeleton,
  LoadingFrame,
  TableSkeleton,
} from "@/components/panel/skeletons";

/** Clientes: header, the search row and the table, as they will appear. */
export default function CustomersLoading() {
  return (
    <LoadingFrame>
      <HeaderSkeleton actions={2} />
      <FilterBarSkeleton fields={3} />
      <TableSkeleton />
    </LoadingFrame>
  );
}

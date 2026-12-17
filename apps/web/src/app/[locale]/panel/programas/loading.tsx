import { CardListSkeleton, HeaderSkeleton, LoadingFrame } from "@/components/panel/skeletons";

/** Programas: the list of program cards. */
export default function ProgramsLoading() {
  return (
    <LoadingFrame>
      <HeaderSkeleton actions={1} />
      <CardListSkeleton />
    </LoadingFrame>
  );
}

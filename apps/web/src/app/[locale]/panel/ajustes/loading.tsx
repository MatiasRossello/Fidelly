import { CardListSkeleton, HeaderSkeleton, LoadingFrame } from "@/components/panel/skeletons";

/** Ajustes and its screens: header and cards. */
export default function SettingsLoading() {
  return (
    <LoadingFrame>
      <HeaderSkeleton />
      <CardListSkeleton count={6} columns="sm:grid-cols-2 xl:grid-cols-3" />
    </LoadingFrame>
  );
}

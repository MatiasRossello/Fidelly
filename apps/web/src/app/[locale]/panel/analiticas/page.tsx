import { ChartColumn } from "lucide-react";
import { EmptySectionPage, sectionMetadata } from "@/components/panel/section-page";

export function generateMetadata() {
  return sectionMetadata("analytics");
}

export default function Page() {
  return <EmptySectionPage section="analytics" icon={ChartColumn} />;
}

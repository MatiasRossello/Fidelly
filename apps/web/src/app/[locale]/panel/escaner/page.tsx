import { ScanLine } from "lucide-react";
import { EmptySectionPage, sectionMetadata } from "@/components/panel/section-page";

export function generateMetadata() {
  return sectionMetadata("scanner");
}

export default function Page() {
  return <EmptySectionPage section="scanner" icon={ScanLine} />;
}

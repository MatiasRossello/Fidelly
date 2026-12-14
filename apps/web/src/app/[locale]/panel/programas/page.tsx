import { Stamp } from "lucide-react";
import { EmptySectionPage, sectionMetadata } from "@/components/panel/section-page";

export function generateMetadata() {
  return sectionMetadata("programs");
}

export default function Page() {
  return <EmptySectionPage section="programs" icon={Stamp} />;
}

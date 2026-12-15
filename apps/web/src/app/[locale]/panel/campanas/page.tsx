import { Megaphone } from "lucide-react";
import { EmptySectionPage, sectionMetadata } from "@/components/panel/section-page";

export function generateMetadata() {
  return sectionMetadata("campaigns");
}

export default function Page() {
  return <EmptySectionPage section="campaigns" icon={Megaphone} />;
}

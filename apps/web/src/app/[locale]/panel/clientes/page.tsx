import { Users } from "lucide-react";
import { EmptySectionPage, sectionMetadata } from "@/components/panel/section-page";

export function generateMetadata() {
  return sectionMetadata("customers");
}

export default function Page() {
  return <EmptySectionPage section="customers" icon={Users} />;
}

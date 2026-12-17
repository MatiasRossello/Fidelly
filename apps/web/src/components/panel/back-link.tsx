import { ChevronLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";

/** Back to the page one level up; on phones the header carries it (MobileHeaderLead). */
export function BackLink({ href, children }: { readonly href: string; readonly children: string }) {
  return (
    <Link
      href={href}
      className="hidden min-h-11 w-fit items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline lg:inline-flex"
    >
      <ChevronLeft aria-hidden="true" className="size-4" />
      {children}
    </Link>
  );
}

"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@fidelly/ui/components/dropdown-menu";
import { Ellipsis } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";

export interface PageMenuItem {
  readonly href: string;
  readonly label: string;
  readonly icon: ReactNode;
}

/**
 * A screen's secondary links. Phones get one "⋯" button with a menu, so they do not stack
 * full-width under the title; from sm up they show as outline buttons.
 */
export function PageMenu({
  label,
  items,
}: {
  readonly label: string;
  readonly items: readonly PageMenuItem[];
}) {
  return (
    <>
      <div className="hidden flex-wrap gap-2 sm:flex">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="inline-flex h-9 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold transition-colors hover:bg-primary-soft/60 [&_svg]:size-4"
          >
            {item.icon}
            {item.label}
          </Link>
        ))}
      </div>
      {/* Not modal: the rest of the page is not hidden from assistive tech while it is open. */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          aria-label={label}
          className="grid size-11 place-items-center rounded-full border border-border bg-surface text-foreground transition-colors data-[state=open]:bg-primary-soft sm:hidden"
        >
          <Ellipsis aria-hidden="true" className="size-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          {items.map((item) => (
            <DropdownMenuItem key={item.href} asChild className="min-h-11 gap-3 [&_svg]:size-4">
              <Link href={item.href}>
                {item.icon}
                {item.label}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}

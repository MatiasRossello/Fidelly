import type { ReactNode } from "react";

/**
 * Save or create actions that stay put on the screen while the page scrolls: over the tab bar
 * on phones, at the bottom right of the content on computers (beside the sidebar). The spacer
 * keeps the end of the page reachable above the bar.
 */
export function FixedActionBar({ children }: { readonly children: ReactNode }) {
  return (
    <>
      <div aria-hidden="true" className="h-20" />
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 lg:bottom-6 lg:left-64">
        <div className="mx-auto grid w-full max-w-6xl justify-items-stretch gap-2 px-4 sm:justify-items-end sm:px-6 lg:px-10 [&>*]:pointer-events-auto">
          {children}
        </div>
      </div>
    </>
  );
}

import type { ReactNode } from "react";

/** "or with your email": a labelled rule between the Google button and the form. */
export function AuthDivider({ children }: { readonly children: ReactNode }) {
  return (
    <p className="flex items-center gap-3 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
      {children}
    </p>
  );
}

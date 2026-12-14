import type { ReactNode } from "react";

import { IntroProvider } from "./_components/intro-context";
import { PageLoader } from "./_components/page-loader";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <IntroProvider>
      <PageLoader />
      {children}
    </IntroProvider>
  );
}

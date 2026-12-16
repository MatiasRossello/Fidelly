import type { ReactNode } from "react";

import { IntroProvider } from "./_components/intro-context";
import { MotionProvider } from "./_components/motion-primitives";
import { PageLoader } from "./_components/page-loader";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <MotionProvider>
      <IntroProvider>
        <PageLoader />
        {children}
      </IntroProvider>
    </MotionProvider>
  );
}

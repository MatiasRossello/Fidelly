import { cn } from "@fidelly/ui/lib/utils";

import { Reveal } from "./motion-primitives";

type SectionHeadingProps = {
  id: string;
  eyebrow: string;
  title: string;
  subtitle?: string;
  className?: string;
};

export function SectionHeading({ id, eyebrow, title, subtitle, className }: SectionHeadingProps) {
  return (
    <Reveal className={cn("mx-auto max-w-2xl text-center", className)}>
      <p className="text-sm font-bold tracking-[0.14em] text-primary uppercase dark:text-accent">
        {eyebrow}
      </p>
      <h2 id={id} className="mt-3 text-3xl font-extrabold tracking-tight text-balance sm:text-5xl">
        {title}
      </h2>
      {subtitle ? (
        <p className="mt-4 text-base leading-7 text-pretty text-muted-foreground sm:text-lg">
          {subtitle}
        </p>
      ) : null}
    </Reveal>
  );
}

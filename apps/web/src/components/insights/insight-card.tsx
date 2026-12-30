import type { ReactNode } from "react";

/** A card that opens with its answer: a small question-like label and the answer in big type. */
export function InsightCard({
  id,
  label,
  answer,
  className = "",
  children,
}: {
  readonly id: string;
  readonly label: string;
  /** Null when there is no single answer (a tie): the label becomes the title. */
  readonly answer: string | null;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={`flex min-w-0 flex-col gap-5 surface-card p-4 sm:p-6 ${className}`}
    >
      <h2 id={id} className="grid gap-0.5">
        {answer === null ? (
          <span className="text-xl">{label}</span>
        ) : (
          <>
            <span className="text-sm font-semibold tracking-normal text-muted-foreground">
              {label}
            </span>{" "}
            <span className="text-2xl first-letter:uppercase">{answer}</span>
          </>
        )}
      </h2>
      {children}
    </section>
  );
}

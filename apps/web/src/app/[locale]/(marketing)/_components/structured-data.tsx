/**
 * Schema.org data for search engines (JSON-LD). A data block is never executed, so the CSP does
 * not apply to it; `<` is escaped so a text can never close the tag (Next.js JSON-LD guide).
 */
export function StructuredData({ data }: { data: Readonly<Record<string, unknown>> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

export interface FaqEntry {
  readonly question: string;
  readonly answer: string;
}

export function faqPageSchema(entries: readonly FaqEntry[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: entries.map((entry) => ({
      "@type": "Question",
      name: entry.question,
      acceptedAnswer: { "@type": "Answer", text: entry.answer },
    })),
  };
}

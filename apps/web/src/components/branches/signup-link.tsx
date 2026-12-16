"use client";

import { Button } from "@fidelly/ui/components/button";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Link } from "@/i18n/navigation";

interface SignupLinkProps {
  readonly url: string;
  readonly png: string;
  readonly svg: string;
  readonly fileName: string;
  readonly printHref: string;
}

/** Link to share, QR to download (PNG and SVG) and a printable page (CLAUDE.md §2.7). */
export function SignupLinkPanel({ url, png, svg, fileName, printHref }: SignupLinkProps) {
  const t = useTranslations("branches.signup");
  const [copied, setCopied] = useState(false);

  // The SVG is markup: a Blob URL, made on click, lets the browser save it as a file.
  const downloadSvg = () => {
    const blobUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const anchor = document.createElement("a");
    anchor.href = blobUrl;
    anchor.download = `${fileName}.svg`;
    anchor.click();
    URL.revokeObjectURL(blobUrl);
  };

  const copy = async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
  };

  return (
    <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-start">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={png}
        alt={t("qrAlt")}
        width={176}
        height={176}
        className="rounded-lg border border-border bg-white"
      />
      <div className="grid gap-3">
        <label className="grid gap-1.5 text-sm font-medium">
          {t("linkLabel")}
          <input
            readOnly
            value={url}
            className="h-11 rounded-lg border border-input bg-surface-elevated px-3 font-mono text-sm"
            onFocus={(event) => {
              event.currentTarget.select();
            }}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => void copy()}>
            {t("copy")}
          </Button>
          <Button asChild variant="outline">
            <a href={png} download={`${fileName}.png`}>
              {t("downloadPng")}
            </a>
          </Button>
          <Button type="button" variant="outline" onClick={downloadSvg}>
            {t("downloadSvg")}
          </Button>
          <Button asChild variant="outline">
            <Link href={printHref}>{t("print")}</Link>
          </Button>
        </div>
        <p role="status" aria-live="polite" className="min-h-5 text-sm text-muted-foreground">
          {copied ? t("copied") : ""}
        </p>
      </div>
    </div>
  );
}

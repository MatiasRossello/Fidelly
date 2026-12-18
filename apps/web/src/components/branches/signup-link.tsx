"use client";

import { Button } from "@fidelly/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@fidelly/ui/components/dropdown-menu";
import { Check, Copy, Download, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Link } from "@/i18n/navigation";

interface SignupLinkProps {
  readonly url: string;
  readonly png: string;
  readonly svg: string;
  readonly fileName: string;
  readonly printHref: string;
  /** Shown above the QR while the program is not active (with the button to activate it). */
  readonly notice?: ReactNode;
}

/** The QR in big, the link, and copy, print and download (PNG and SVG) (CLAUDE.md §2.7). */
export function SignupLinkPanel({ url, png, svg, fileName, printHref, notice }: SignupLinkProps) {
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
    <div className="mx-auto grid w-full max-w-md justify-items-center gap-5">
      {notice}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={png}
        alt={t("qrAlt")}
        width={240}
        height={240}
        className="size-60 rounded-3xl border border-border bg-white p-3 shadow-card"
      />
      <label className="grid w-full gap-1.5 text-sm font-medium">
        {t("linkLabel")}
        <input
          readOnly
          value={url}
          className="h-11 rounded-xl border border-input bg-surface-elevated px-3 text-center font-mono text-sm"
          onFocus={(event) => {
            event.currentTarget.select();
          }}
        />
      </label>
      <div className="grid w-full grid-cols-3 gap-2">
        <Button
          type="button"
          className="h-auto min-h-14 flex-col gap-1 py-2"
          onClick={() => void copy()}
        >
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {t("copy")}
        </Button>
        <Button asChild variant="outline" className="h-auto min-h-14 flex-col gap-1 py-2">
          <Link href={printHref}>
            <Printer aria-hidden="true" />
            {t("print")}
          </Link>
        </Button>
        {/* Not modal: the rest of the page stays readable to assistive tech while it is open. */}
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" className="h-auto min-h-14 flex-col gap-1 py-2">
              <Download aria-hidden="true" />
              {t("download")}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-48">
            <DropdownMenuItem asChild className="min-h-11">
              <a href={png} download={`${fileName}.png`}>
                {t("downloadPng")}
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem className="min-h-11" onSelect={downloadSvg}>
              {t("downloadSvg")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <p role="status" aria-live="polite" className="min-h-5 text-sm text-muted-foreground">
        {copied ? t("copied") : ""}
      </p>
    </div>
  );
}

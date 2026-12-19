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

  const steps = ["print", "place", "scan"] as const;

  return (
    <div className="grid overflow-hidden surface-card lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* The QR as the customer meets it: a small poster in the brand's colours. */}
      <div className="grid content-center justify-items-center gap-4 bg-primary px-6 py-8 text-center text-primary-foreground sm:py-10">
        <p className="text-xs font-semibold tracking-[0.14em] uppercase opacity-80">
          {t("posterEyebrow")}
        </p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={png}
          alt={t("qrAlt")}
          width={224}
          height={224}
          className="size-52 rounded-3xl bg-white p-3 shadow-raised sm:size-56"
        />
        <p className="font-heading text-xl font-extrabold text-balance">{t("posterCall")}</p>
      </div>

      <div className="grid content-start gap-6 p-5 sm:p-8">
        {notice}
        <div className="grid gap-1">
          <h2 className="text-xl">{t("stepsTitle")}</h2>
          <p className="text-sm text-pretty text-muted-foreground">{t("stepsIntro")}</p>
        </div>
        <ol className="grid gap-3">
          {steps.map((key, index) => (
            <li key={key} className="flex items-start gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-bold text-primary-soft-foreground">
                {index + 1}
              </span>
              <span className="pt-0.5 text-sm text-pretty">{t(`steps.${key}`)}</span>
            </li>
          ))}
        </ol>

        <div className="grid gap-1.5">
          <label htmlFor="signup-link" className="text-sm font-medium">
            {t("linkLabel")}
          </label>
          <div className="flex items-center gap-2 rounded-2xl border border-input bg-surface-elevated p-1.5 pl-3">
            <input
              id="signup-link"
              readOnly
              value={url}
              className="h-9 min-w-0 grow bg-transparent font-mono text-sm outline-none"
              onFocus={(event) => {
                event.currentTarget.select();
              }}
            />
            <Button type="button" size="sm" className="shrink-0" onClick={() => void copy()}>
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              {copied ? t("copiedShort") : t("copy")}
            </Button>
          </div>
          <p role="status" aria-live="polite" className="sr-only">
            {copied ? t("copied") : ""}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href={printHref}>
              <Printer aria-hidden="true" />
              {t("print")}
            </Link>
          </Button>
          {/* Not modal: the rest of the page stays readable to assistive tech while it is open. */}
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline">
                <Download aria-hidden="true" />
                {t("download")}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-48">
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
      </div>
    </div>
  );
}

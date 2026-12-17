"use client";

import { ChevronLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { backTargetOf } from "./nav-items";
import { BrandLink } from "./panel-nav";

/**
 * Left side of the phone header: the brand on a section's main page, a back arrow to the page
 * one level up everywhere else (Ajustes → Comercio has no other way back on a phone).
 */
export function MobileHeaderLead() {
  const t = useTranslations("nav");
  const back = backTargetOf(usePathname());
  if (!back) return <BrandLink />;
  return (
    <Link
      href={back.href}
      aria-label={t("back", { section: t(back.label) })}
      className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-base font-semibold text-primary active:bg-primary-soft/60"
    >
      <ChevronLeft aria-hidden="true" className="size-5" />
      {t(back.label)}
    </Link>
  );
}

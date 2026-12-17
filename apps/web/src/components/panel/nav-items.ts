import {
  ChartColumn,
  LayoutDashboard,
  Megaphone,
  ScanLine,
  Settings,
  Stamp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { paths } from "@/lib/paths";

export type NavKey =
  "summary" | "customers" | "analytics" | "programs" | "scanner" | "campaigns" | "settings";

export interface NavItem {
  readonly key: NavKey;
  readonly href: string;
  readonly icon: LucideIcon;
  /** Shown in the mobile bottom bar; the rest go under "More". */
  readonly primaryOnMobile: boolean;
}

/** Panel sections (CLAUDE.md §7), in menu order. */
export const navItems: readonly NavItem[] = [
  { key: "summary", href: paths.panel, icon: LayoutDashboard, primaryOnMobile: true },
  { key: "customers", href: paths.customers, icon: Users, primaryOnMobile: true },
  { key: "scanner", href: paths.scanner, icon: ScanLine, primaryOnMobile: true },
  { key: "programs", href: paths.programs, icon: Stamp, primaryOnMobile: true },
  { key: "analytics", href: paths.analytics, icon: ChartColumn, primaryOnMobile: false },
  { key: "campaigns", href: paths.campaigns, icon: Megaphone, primaryOnMobile: false },
  { key: "settings", href: paths.settings, icon: Settings, primaryOnMobile: false },
];

/** `/panel` only matches itself; other sections also match their sub-pages. */
export function isActive(pathname: string, href: string): boolean {
  if (href === paths.panel) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Where the phone header's back arrow leads: the page one level up, named by its section. */
export type BackTarget = { readonly href: string; readonly label: NavKey | "branches" | "program" };

export function backTargetOf(pathname: string): BackTarget | null {
  if (pathname.startsWith(`${paths.branches}/`)) return { href: paths.branches, label: "branches" };
  const print = /^(\/panel\/programas\/[^/]+)\/imprimir$/.exec(pathname);
  if (print?.[1]) return { href: print[1], label: "program" };
  const section = navItems.find(
    (item) => item.href !== paths.panel && pathname.startsWith(`${item.href}/`),
  );
  return section ? { href: section.href, label: section.key } : null;
}

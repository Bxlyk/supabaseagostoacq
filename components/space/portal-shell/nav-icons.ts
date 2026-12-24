import {
  BadgeCheck,
  BriefcaseBusiness,
  FileText,
  Gem,
  House,
  Kanban,
  LayoutDashboard,
  MessageSquare,
  MessagesSquare,
  ReceiptText,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { NavIcon } from "@/lib/navigation";

export const NAV_ICONS: Record<NavIcon, LucideIcon> = {
  home: House,
  jobs: BriefcaseBusiness,
  resume: FileText,
  tracker: Kanban,
  practice: MessageSquare,
  plans: Gem,
  candidates: Users,
  invoices: ReceiptText,
  messages: MessagesSquare,
  overview: LayoutDashboard,
  hires: BadgeCheck,
};

/** Home matches exactly; every other item also owns its sub-pages. */
export function isActivePath(pathname: string, href: string, rootHref: string) {
  return href === rootHref ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

export function initialsOf(name: string | null, fallback: string) {
  const source = (name ?? "").trim() || fallback;
  const parts = source.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase() || "?";
}

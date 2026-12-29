import {
  Briefcase,
  FileText,
  Handshake,
  Home,
  Kanban,
  LayoutDashboard,
  MessageCircle,
  Mic,
  Receipt,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import { NAV_ALIASES, type NavIcon } from "@/lib/navigation";

export const NAV_ICONS: Record<NavIcon, LucideIcon> = {
  home: Home,
  jobs: Briefcase,
  resume: FileText,
  tracker: Kanban,
  practice: Mic,
  plans: Sparkles,
  candidates: Users,
  invoices: Receipt,
  messages: MessageCircle,
  overview: LayoutDashboard,
  hires: Handshake,
};

export function isActivePath(pathname: string, href: string, rootHref: string) {
  if (href === rootHref) return pathname === href;
  return [href, ...(NAV_ALIASES[href] ?? [])].some((base) => pathname === base || pathname.startsWith(`${base}/`));
}

export function initialsOf(fullName: string | null, email: string) {
  const source = fullName?.trim() || email;
  const parts = source.split(/[\s@]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "A") + (parts[1]?.[0] ?? "")).toUpperCase();
}

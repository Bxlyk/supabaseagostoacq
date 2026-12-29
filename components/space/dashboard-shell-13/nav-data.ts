import { BookOpen, GraduationCap, Users, FileChartColumn, ClipboardCheck, Clock, ListTodo, MessageSquare, CalendarDays, Kanban, UserCheck, Briefcase, BarChart3, BriefcaseBusiness, Handshake, Settings, type LucideIcon } from "lucide-react";
import type { BackOfficeRole } from "@/components/space/dashboard-shell-13/types";

export type NavItem = {
  label?: string;
  isSection?: boolean;
  title?: string;
  icon?: LucideIcon;
  href?: string;
  children?: NavItem[];
  isActive?: boolean;
};

export type SidebarPromo = { title: string; subtitle: string; cta: string; href: string };

const STAFFING: NavItem[] = [
  { label: "Staffing", isSection: true },
  { title: "Job orders", icon: Briefcase, href: "/staff/job-orders" },
  { title: "Pipeline", icon: Kanban, href: "/staff/pipeline" },
  { title: "Reviews", icon: UserCheck, href: "/staff/reviews" },
  { title: "Interviews", icon: CalendarDays, href: "/staff/interviews" },
  { title: "Messages", icon: MessageSquare, href: "/staff/messages" },
  { title: "Tasks", icon: ListTodo, href: "/staff/tasks" },
  { label: "Operations", isSection: true },
  { title: "Timesheets & invoices", icon: Clock, href: "/staff/timesheets" },
  { title: "Assessments", icon: ClipboardCheck, href: "/staff/assessments" },
  { title: "Coaching", icon: GraduationCap, href: "/staff/coaching" },
  { title: "Learning content", icon: BookOpen, href: "/staff/learning" },
];

/** Only screens that exist are listed. */
export function backOfficeNav(role: BackOfficeRole): NavItem[] {
  switch (role) {
    case "staff":
      return [
        { label: "Dashboards", isSection: true },
        { title: "Overview", icon: BarChart3, href: "/staff" },
        ...STAFFING,
        { label: "Account", isSection: true },
        { title: "Settings", icon: Settings, href: "/staff/settings" },
      ];
    case "admin":
      return [
        { label: "Dashboards", isSection: true },
        { title: "Overview", icon: BarChart3, href: "/admin" },
        { title: "Reports", icon: FileChartColumn, href: "/admin/reports" },
        { title: "Staff view", icon: BriefcaseBusiness, href: "/staff" },
        { label: "Admin", isSection: true },
        { title: "Mark as hired", icon: Handshake, href: "/admin/hires" },
        { title: "Users", icon: Users, href: "/admin/users" },
        ...STAFFING,
        { label: "Account", isSection: true },
        { title: "Settings", icon: Settings, href: "/staff/settings" },
      ];
    default: {
      const unreachable: never = role;
      return unreachable;
    }
  }
}

export function sidebarPromo(role: BackOfficeRole): SidebarPromo {
  switch (role) {
    case "staff":
      return {
        title: "Review applicants",
        subtitle: "Submit or decline new applications",
        cta: "Open queue",
        href: "/staff/pipeline",
      };
    case "admin":
      return {
        title: "Record a hire",
        subtitle: "Placement, invoice and employer notice in one step",
        cta: "Mark as hired",
        href: "/admin/hires",
      };
    default: {
      const unreachable: never = role;
      return unreachable;
    }
  }
}

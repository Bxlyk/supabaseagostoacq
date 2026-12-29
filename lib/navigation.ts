import type { AppRole } from "@/lib/auth/roles";

export type NavIcon =
  | "home"
  | "jobs"
  | "resume"
  | "tracker"
  | "practice"
  | "plans"
  | "candidates"
  | "invoices"
  | "messages"
  | "overview"
  | "hires";

/** `desktop` items show in the sidebar only; the phone bottom bar holds five items. */
export type NavItem = { href: string; label: string; icon: NavIcon; desktopOnly?: boolean };

/** Secondary routes that highlight a parent nav item. */
export const NAV_ALIASES: Record<string, string[]> = {
  "/app/practice": ["/app/assessments", "/app/cover-letters", "/app/networking", "/app/learning"],
  "/employer/invoices": ["/employer/timesheets"],
  "/employer/candidates": ["/employer/interviews"],
};

/** Seeker and employer navigation (the back office has its own in `dashboard-shell-13/nav-data.ts`). */
export function navForRole(role: AppRole): NavItem[] {
  switch (role) {
    case "seeker":
      return [
        { href: "/app", label: "Home", icon: "home" },
        { href: "/app/jobs", label: "Jobs", icon: "jobs" },
        { href: "/app/resumes", label: "Resume", icon: "resume" },
        { href: "/app/applications", label: "Tracker", icon: "tracker" },
        { href: "/app/practice", label: "Practice", icon: "practice" },
        { href: "/app/plans", label: "Plans & coaching", icon: "plans", desktopOnly: true },
      ];
    case "client":
      return [
        { href: "/employer", label: "Home", icon: "home" },
        { href: "/employer/jobs", label: "Jobs", icon: "jobs" },
        { href: "/employer/candidates", label: "Candidates", icon: "candidates" },
        { href: "/employer/invoices", label: "Invoices", icon: "invoices" },
        { href: "/employer/messages", label: "Messages", icon: "messages" },
      ];
    case "staff":
      return [{ href: "/staff", label: "Overview", icon: "overview" }];
    case "admin":
      return [
        { href: "/admin", label: "Overview", icon: "overview" },
        { href: "/admin/hires", label: "Mark as hired", icon: "hires" },
        { href: "/staff", label: "Staff view", icon: "overview" },
      ];
    default: {
      const unreachable: never = role;
      return unreachable;
    }
  }
}

/** Where the floating "Chat with Bria" button goes; employers use their Messages tab instead. */
export function chatHrefForRole(role: AppRole): string | null {
  switch (role) {
    case "seeker":
      return "/app/chat";
    case "client":
    case "staff":
    case "admin":
      return null;
    default: {
      const unreachable: never = role;
      return unreachable;
    }
  }
}

export function settingsHrefForRole(role: AppRole): string | null {
  switch (role) {
    case "seeker":
      return "/app/settings";
    case "client":
      return "/employer/settings";
    case "staff":
    case "admin":
      return "/staff/settings";
    default: {
      const unreachable: never = role;
      return unreachable;
    }
  }
}

export function roleLabel(role: AppRole): string {
  switch (role) {
    case "seeker":
      return "Job seeker";
    case "client":
      return "Employer";
    case "staff":
      return "Staff";
    case "admin":
      return "Admin";
    default: {
      const unreachable: never = role;
      return unreachable;
    }
  }
}

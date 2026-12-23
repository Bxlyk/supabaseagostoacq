import type { AppRole } from "@/lib/auth/roles";

export type NavItem = { href: string; label: string };

/** Sidebar links per role. Only screens that exist are listed. */
export function navForRole(role: AppRole): NavItem[] {
  switch (role) {
    case "seeker":
      return [
        { href: "/app", label: "Home" },
        { href: "/app/settings", label: "Settings" },
      ];
    case "client":
      return [{ href: "/employer/candidates", label: "Candidates to review" }];
    case "staff":
      return [{ href: "/staff", label: "Overview" }];
    case "admin":
      return [
        { href: "/admin", label: "Overview" },
        { href: "/admin/hires", label: "Mark as hired" },
        { href: "/staff", label: "Staff view" },
      ];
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

export const APP_ROLES = ["seeker", "client", "staff", "admin"] as const;
export type AppRole = (typeof APP_ROLES)[number];

/** Roles a visitor may choose at sign-up. staff/admin are assigned by an admin only. */
export const SIGNUP_ROLES = ["seeker", "client"] as const;
export type SignupRole = (typeof SIGNUP_ROLES)[number];

export function isAppRole(value: unknown): value is AppRole {
  return typeof value === "string" && (APP_ROLES as readonly string[]).includes(value);
}

export function isSignupRole(value: unknown): value is SignupRole {
  return typeof value === "string" && (SIGNUP_ROLES as readonly string[]).includes(value);
}

/** Where each role lands after sign-in. */
export function homeForRole(role: AppRole): string {
  switch (role) {
    case "seeker":
      return "/app";
    case "client":
      return "/employer";
    case "staff":
      return "/staff";
    case "admin":
      return "/admin";
    default: {
      const unreachable: never = role;
      return unreachable;
    }
  }
}

/** Top-level route areas and which roles may open them. */
export const ROUTE_AREAS = [
  { prefix: "/app", roles: ["seeker"] },
  { prefix: "/employer", roles: ["client"] },
  { prefix: "/staff", roles: ["staff", "admin"] },
  { prefix: "/admin", roles: ["admin"] },
] as const satisfies ReadonlyArray<{ prefix: string; roles: readonly AppRole[] }>;

export function areaForPath(pathname: string) {
  return ROUTE_AREAS.find(
    (area) => pathname === area.prefix || pathname.startsWith(`${area.prefix}/`),
  );
}

export function canOpenArea(role: AppRole, pathname: string): boolean {
  const area = areaForPath(pathname);
  if (!area) return true;
  return (area.roles as readonly AppRole[]).includes(role);
}

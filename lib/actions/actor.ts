import "server-only";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/session";
import type { AppRole } from "@/lib/auth/roles";

/**
 * The signed-in user if they hold one of `roles`, else an error message. Server actions
 * use this instead of `requireRole` so callers get a result rather than a redirect.
 */
export async function actor(roles: readonly AppRole[]): Promise<{ user: CurrentUser } | { error: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in again." };
  if (!roles.includes(user.role)) return { error: "You don't have access to do that." };
  return { user };
}

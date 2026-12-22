import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { homeForRole, isAppRole, type AppRole } from "@/lib/auth/roles";

export type CurrentUser = {
  id: string;
  email: string;
  role: AppRole;
  fullName: string | null;
};

/** Returns the signed-in user and their app role, or null. Validates the JWT via getClaims. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, role")
    .eq("id", claims.sub)
    .maybeSingle();

  if (!profile || !isAppRole(profile.role)) return null;

  return {
    id: profile.id,
    email: profile.email,
    role: profile.role,
    fullName: profile.full_name,
  };
}

/** Use at the top of each route area's layout. Redirects instead of rendering. */
export async function requireRole(allowed: readonly AppRole[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  if (!allowed.includes(user.role)) redirect(homeForRole(user.role));
  return user;
}

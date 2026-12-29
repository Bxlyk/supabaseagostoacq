import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { areaForPath, canOpenArea, homeForRole, isAppRole } from "@/lib/auth/roles";
import type { Database } from "@/lib/supabase/database.types";

// `/api/cron` routes check CRON_SECRET themselves. `/r/<token>` is the public resume share.
const PUBLIC_PREFIXES = ["/sign-in", "/sign-up", "/auth", "/forgot-password", "/reset-password", "/api/cron", "/r"];

function isPublicPath(pathname: string) {
  return (
    pathname === "/" ||
    PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  );
}

/**
 * Refreshes the Supabase session cookie, sends signed-out visitors to /sign-in,
 * and keeps each role inside its own route area. The same checks run again on
 * the server in each area's layout (defense in depth); RLS is the real boundary.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // Do not run code between createServerClient and getClaims().
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const { pathname } = request.nextUrl;

  const redirectTo = (path: string) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  };

  if (!claims) {
    if (isPublicPath(pathname)) return response;
    return redirectTo("/sign-in");
  }

  // Signed in: only look up the role when it matters.
  const needsRole = areaForPath(pathname) !== undefined || pathname === "/sign-in" || pathname === "/sign-up";
  if (!needsRole) return response;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", claims.sub)
    .maybeSingle();

  const role = profile?.role;
  if (!isAppRole(role)) return response;

  if (pathname === "/sign-in" || pathname === "/sign-up") return redirectTo(homeForRole(role));
  if (!canOpenArea(role, pathname)) return redirectTo(homeForRole(role));

  return response;
}

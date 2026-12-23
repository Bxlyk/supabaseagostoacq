import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { homeForRole } from "@/lib/auth/roles";

/** Lands email confirmation, magic and password-reset links (PKCE `code` or `token_hash`). */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const supabase = await createClient();
  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  }

  const url = request.nextUrl.clone();
  url.search = "";
  if (!ok) {
    url.pathname = "/sign-in";
    url.searchParams.set("error", "link");
    return NextResponse.redirect(url);
  }

  const next = searchParams.get("next");
  if (next && isSafeNext(next)) {
    url.pathname = next;
    return NextResponse.redirect(url);
  }

  const user = await getCurrentUser();
  url.pathname = user ? homeForRole(user.role) : "/";
  return NextResponse.redirect(url);
}

/** Only known same-site landing pages, never an arbitrary URL from the email link. */
function isSafeNext(next: string) {
  return next === "/reset-password";
}

"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const DEV_ADMIN_EMAIL = process.env.DEV_ADMIN_EMAIL ?? "dev-admin@agostoacq.test";

/**
 * Local development only: signs in as a dev admin without a password.
 * Production builds refuse it, and the button that calls it is not rendered there.
 */
export async function devSignInAsAdmin(): Promise<{ error: string }> {
  if (process.env.NODE_ENV !== "development") return { error: "Not available." };

  const admin = createAdminClient();
  const created = await admin.auth.admin.createUser({
    email: DEV_ADMIN_EMAIL,
    email_confirm: true,
    user_metadata: { role: "seeker", full_name: "Dev Admin" },
  });
  if (created.error && created.error.code !== "email_exists") return { error: created.error.message };

  const link = await admin.auth.admin.generateLink({ type: "magiclink", email: DEV_ADMIN_EMAIL });
  if (link.error) return { error: link.error.message };

  const promoted = await admin.from("profiles").update({ role: "admin" }).eq("id", link.data.user.id);
  if (promoted.error) return { error: promoted.error.message };

  const supabase = await createClient();
  const session = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: link.data.properties.hashed_token });
  if (session.error) return { error: session.error.message };

  redirect("/admin");
}

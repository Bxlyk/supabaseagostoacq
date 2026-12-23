"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { homeForRole, isAppRole, type AppRole } from "@/lib/auth/roles";

const DEV_ADMIN_EMAIL = process.env.DEV_ADMIN_EMAIL ?? "dev-admin@agostoacq.test";

type DevAccount = {
  /** Seeded by `pnpm seed:demo`; preferred so the screens have data. */
  demoEmail?: string;
  fallbackEmail: string;
  fullName: string;
  companyName?: string;
};

function devAccount(role: AppRole): DevAccount {
  switch (role) {
    case "seeker":
      return { demoEmail: "daniel-kim@demo.agostoacq.test", fallbackEmail: "dev-seeker@agostoacq.test", fullName: "Dev Seeker" };
    case "client":
      return {
        demoEmail: "acme@demo.agostoacq.test",
        fallbackEmail: "dev-employer@agostoacq.test",
        fullName: "Dev Employer",
        companyName: "Dev Employer Co",
      };
    case "staff":
      return { demoEmail: "jordan-reyes@demo.agostoacq.test", fallbackEmail: "dev-staff@agostoacq.test", fullName: "Dev Staff" };
    case "admin":
      return { fallbackEmail: DEV_ADMIN_EMAIL, fullName: "Dev Admin" };
    default: {
      const unreachable: never = role;
      return unreachable;
    }
  }
}

/**
 * Local development only: signs in as any role without a password.
 * Production builds refuse it, and the buttons that call it are not rendered there.
 */
export async function devSignInAs(role: AppRole): Promise<{ error: string }> {
  if (process.env.NODE_ENV !== "development") return { error: "Not available." };
  if (!isAppRole(role)) return { error: "Unknown role." };

  const admin = createAdminClient();
  const account = devAccount(role);

  let email = account.fallbackEmail;
  if (account.demoEmail) {
    const { data } = await admin.from("profiles").select("id").eq("email", account.demoEmail).maybeSingle();
    if (data) email = account.demoEmail;
  }

  if (email === account.fallbackEmail) {
    // Sign-up trigger only accepts seeker/client; staff and admin are promoted below.
    const created = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: {
        role: role === "client" ? "client" : "seeker",
        full_name: account.fullName,
        ...(account.companyName ? { company_name: account.companyName } : {}),
      },
    });
    if (created.error && created.error.code !== "email_exists") return { error: created.error.message };
  }

  const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (link.error) return { error: link.error.message };

  if (role === "staff" || role === "admin") {
    const promoted = await admin.from("profiles").update({ role }).eq("id", link.data.user.id);
    if (promoted.error) return { error: promoted.error.message };
  }

  const supabase = await createClient();
  const session = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: link.data.properties.hashed_token });
  if (session.error) return { error: session.error.message };

  redirect(homeForRole(role));
}

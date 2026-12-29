"use server";

import { revalidatePath } from "next/cache";
import { actor } from "@/lib/actions/actor";
import { dbError, fail, isMissingSchema, UNAVAILABLE, type ActionResult } from "@/lib/actions/result";
import { isEmail, isId, isObject, text } from "@/lib/actions/validate";
import { siteOrigin } from "@/lib/auth/origin";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

function refresh() {
  revalidatePath("/staff", "layout");
  revalidatePath("/admin", "layout");
}

/** Admin only. Sends a staff invite and gives the new account the staff role. */
export async function inviteStaff(input: { email: string; fullName: string }): Promise<ActionResult<{ userId: string }>> {
  const who = await actor(["admin"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input)) return fail("Enter a name and email.");
  const email = text(input.email, 320)?.toLowerCase() ?? "";
  const fullName = text(input.fullName, 120);
  if (!fullName) return fail("Enter their name.");
  if (!isEmail(email)) return fail("Enter a valid email address.");

  const supabase = await createClient();
  // Check before inviting, so no email goes out while the access log is missing.
  const ready = await supabase.from("account_events").select("id").limit(1);
  if (ready.error) return isMissingSchema(ready.error) ? fail(UNAVAILABLE) : dbError(ready.error, "Could not send the invite.");

  const existing = await supabase.from("profiles").select("id").eq("email", email).limit(1);
  if (existing.error) return dbError(existing.error, "Could not send the invite.");
  if (existing.data?.length) return fail("That email already has an account. Change its role instead.");

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return fail("Invites are not set up on this server.");
  }
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName },
    redirectTo: `${await siteOrigin()}/auth/invite`,
  });
  if (error || !data.user) {
    if (error?.status === 429) return fail("Too many invites were sent. Wait a while and try again.");
    if (error?.code === "email_exists") return fail("That email already has an account. Change its role instead.");
    console.error("Invite failed", error?.code ?? "unknown");
    return fail("Could not send the invite.");
  }

  const userId = data.user.id;
  const recorded = await supabase.schema("api").rpc("admin_record_staff_invite", { p_user_id: userId });
  if (recorded.error) {
    await admin.auth.admin.deleteUser(userId);
    return dbError(recorded.error, "Could not finish the invite.");
  }
  refresh();
  return { ok: true, data: { userId } };
}

/** Admin only. The database blocks deactivated accounts and logs each change. */
export async function setAccountActive(userId: string, active: boolean, reason?: string | null): Promise<ActionResult> {
  const who = await actor(["admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(userId)) return fail("User not found.");
  if (typeof active !== "boolean") return fail("Choose whether the account is active.");
  if (!active && userId === who.user.id) return fail("You cannot deactivate your own account.");
  const supabase = await createClient();
  const { error } = await supabase.schema("api").rpc("admin_set_account_active", {
    p_user_id: userId,
    p_active: active,
    p_reason: text(reason, 500) ?? undefined,
  });
  if (error) return dbError(error, "Could not change account access.");
  refresh();
  return { ok: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { actor } from "@/lib/actions/actor";
import { dbError, fail, type ActionResult } from "@/lib/actions/result";
import { homeForRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

/** Marks one notification read, or all of the caller's when `id` is omitted. */
export async function markNotificationsRead(id?: string): Promise<ActionResult> {
  const who = await actor(["seeker", "client", "staff", "admin"]);
  if ("error" in who) return fail(who.error);
  const supabase = await createClient();
  let query = supabase.from("notifications").update({ is_read: true }).eq("user_id", who.user.id).eq("is_read", false);
  if (id) query = query.eq("id", id);
  const { error } = await query;
  if (error) return dbError(error);
  revalidatePath(homeForRole(who.user.role), "layout");
  return { ok: true };
}

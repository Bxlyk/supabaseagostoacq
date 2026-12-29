"use server";

import { revalidatePath } from "next/cache";
import { actor } from "@/lib/actions/actor";
import { dbError, fail, type ActionResult } from "@/lib/actions/result";
import { isId, isObject, text, timestamp } from "@/lib/actions/validate";
import { AI_UNAVAILABLE, tryAi } from "@/lib/ai/safe";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type PlanUsageRow = {
  plan: string;
  status: string;
  tool: string;
  used: number;
  monthlyLimit: number | null;
  remaining: number | null;
};

/** The signed-in seeker's plan and this month's AI use. */
export async function getMyPlanUsage(): Promise<ActionResult<PlanUsageRow[]>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  const supabase = await createClient();
  const { data, error } = await supabase.schema("api").rpc("my_plan_usage");
  if (error) return dbError(error, "Could not load your plan.");
  return {
    ok: true,
    data: (data ?? []).map((row) => ({
      plan: row.plan,
      status: row.status,
      tool: row.tool,
      used: row.used,
      monthlyLimit: row.monthly_limit,
      remaining: row.remaining,
    })),
  };
}

export type RewriteResult =
  | { locked: true; purchaseId: string; status: string }
  | { locked: false; purchaseId: string; status: string; rewrite: string; rationale: string };

/**
 * Rewrites one resume bullet. The new text is returned only when the purchase is
 * unlocked (free allowance, premium, or coaching). Otherwise only the purchase id
 * comes back; the text stays on the server until payment is confirmed.
 */
export async function requestBulletRewrite(input: {
  resumeId: string;
  bullet: string;
  targetTitle?: string | null;
}): Promise<ActionResult<RewriteResult>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input) || !isId(input.resumeId)) return fail("Resume not found.");
  const bullet = text(input.bullet, 2000);
  if (!bullet) return fail("Add the bullet to rewrite.");

  const supabase = await createClient();
  const [{ data: resume }, { data: seeker }] = await Promise.all([
    supabase.from("resumes").select("id, tailored_for_title").eq("id", input.resumeId).maybeSingle(),
    supabase.from("seeker_profiles").select("desired_title").eq("id", who.user.id).maybeSingle(),
  ]);
  if (!resume) return fail("Resume not found.");

  const targetTitle = text(input.targetTitle, 200) ?? resume.tailored_for_title ?? seeker?.desired_title ?? null;
  const generated = await tryAi((ai) => ai.rewriteBullet({ bullet, targetTitle }));
  if (!generated?.rewrite?.trim()) return fail(AI_UNAVAILABLE);

  const { data, error } = await createAdminClient().schema("api").rpc("server_create_rewrite", {
    p_seeker_id: who.user.id,
    p_resume_id: resume.id,
    p_original_bullet: bullet,
    p_target_title: targetTitle ?? "",
    p_rewrite_text: generated.rewrite,
    p_rationale: generated.rationale,
  });
  const row = data?.[0];
  if (error || !row) return dbError(error, "Could not save the rewrite.");

  revalidatePath("/app", "layout");
  if (row.locked || !row.rewrite_text) {
    return { ok: true, data: { locked: true, purchaseId: row.purchase_id, status: row.status } };
  }
  return {
    ok: true,
    data: {
      locked: false,
      purchaseId: row.purchase_id,
      status: row.status,
      rewrite: row.rewrite_text,
      rationale: row.rationale ?? "",
    },
  };
}

/** Returns the rewrite text only when this seeker owns an unlocked purchase. */
export async function getRewrite(purchaseId: string): Promise<ActionResult<{ rewrite: string; rationale: string; status: string }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(purchaseId)) return fail("Rewrite not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.schema("api").rpc("get_rewrite", { p_purchase_id: purchaseId });
  const row = data?.[0];
  if (error || !row) return dbError(error, "This rewrite is locked until payment is confirmed.");
  return { ok: true, data: { rewrite: row.rewrite_text, rationale: row.rationale, status: row.status } };
}

export async function requestCoachingSession(input: { packageId: string; note?: string | null }): Promise<ActionResult<{ sessionId: string }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input) || !isId(input.packageId)) return fail("Pick a coaching package.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("coaching_sessions")
    .insert({ seeker_id: who.user.id, package_id: input.packageId, seeker_note: text(input.note, 2000) })
    .select("id")
    .single();
  if (error || !data) return dbError(error, "Could not request that session.");
  revalidatePath("/app", "layout");
  return { ok: true, data: { sessionId: data.id } };
}

export async function cancelCoachingSession(sessionId: string): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(sessionId)) return fail("Session not found.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("coaching_sessions")
    .update({ status: "cancelled" })
    .eq("id", sessionId)
    .select("id");
  if (error) return dbError(error, "Could not cancel that session.");
  if (!data?.length) return fail("Session not found.");
  revalidatePath("/app", "layout");
  return { ok: true };
}

/** Staff: assign a coach and a time. Payment is still Phase 4. */
export async function scheduleCoachingSession(input: {
  sessionId: string;
  coachId: string;
  scheduledAt: string;
}): Promise<ActionResult> {
  const who = await actor(["staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input) || !isId(input.sessionId)) return fail("Session not found.");
  if (!isId(input.coachId)) return fail("Pick a coach.");
  const when = timestamp(input.scheduledAt);
  if (!when) return fail("Pick a valid time.");
  if (Date.parse(when) < Date.now() - 5 * 60_000) return fail("Pick a time in the future.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("coaching_sessions")
    .update({ coach_id: input.coachId, scheduled_at: when, status: "scheduled" })
    .eq("id", input.sessionId)
    .in("status", ["requested", "scheduled"])
    .select("id");
  if (error) return dbError(error, "Could not schedule that session.");
  if (!data?.length) return fail("This session is closed or no longer exists.");
  revalidatePath("/staff", "layout");
  revalidatePath("/admin", "layout");
  return { ok: true };
}

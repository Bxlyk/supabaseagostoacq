"use server";

import { revalidatePath } from "next/cache";
import { actor } from "@/lib/actions/actor";
import { dbError, fail, type ActionResult } from "@/lib/actions/result";
import { isId, isNumberIn, isObject, text } from "@/lib/actions/validate";
import { createClient } from "@/lib/supabase/server";

const STAFF = ["staff", "admin"] as const;

function refresh() {
  revalidatePath("/", "layout");
}

/** FE-060: staff close a coaching session. */
export async function setCoachingOutcome(sessionId: string, outcome: string): Promise<ActionResult> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(sessionId)) return fail("Session not found.");
  if (outcome !== "completed" && outcome !== "cancelled") return fail("Pick completed or cancelled.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("coaching_sessions")
    .update({ status: outcome })
    .eq("id", sessionId)
    .in("status", outcome === "completed" ? ["scheduled"] : ["requested", "scheduled"])
    .select("id");
  if (error) return dbError(error, "Could not update that session.");
  if (!data?.length) return fail(outcome === "completed" ? "Only scheduled sessions can be completed." : "This session is already closed.");
  refresh();
  return { ok: true };
}

export type CoachingPackageInput = {
  slug: string;
  title: string;
  description?: string | null;
  priceCents: number;
  sessionCount: number;
  isPublished?: boolean;
};

/** FE-060: staff create (no id) or edit a coaching package. Prices are placeholders until payments. */
export async function saveCoachingPackage(input: CoachingPackageInput, packageId?: string): Promise<ActionResult<{ packageId: string }>> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isObject(input)) return fail("Fill in the package.");
  if (packageId !== undefined && !isId(packageId)) return fail("Package not found.");
  const title = text(input.title, 120);
  if (!title) return fail("Add a title.");
  const slug = text(input.slug, 100)?.toLowerCase();
  if (!slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return fail("Use lowercase letters, numbers and dashes for the link name.");
  if (!Number.isInteger(input.priceCents) || !isNumberIn(input.priceCents, 0, 10_000_000)) return fail("Enter a valid price.");
  if (!Number.isInteger(input.sessionCount) || !isNumberIn(input.sessionCount, 1, 50)) return fail("Packages have 1 to 50 sessions.");
  if (input.isPublished !== undefined && typeof input.isPublished !== "boolean") return fail("Choose whether to publish.");
  const fields = {
    slug,
    title,
    description: text(input.description, 2000),
    price_cents: input.priceCents,
    session_count: input.sessionCount,
    ...(input.isPublished !== undefined && { is_published: input.isPublished }),
  };
  const supabase = await createClient();
  const { data, error } = packageId
    ? await supabase.from("coaching_packages").update(fields).eq("id", packageId).select("id").maybeSingle()
    : await supabase.from("coaching_packages").insert(fields).select("id").single();
  if (error) return dbError(error, "Could not save the package.");
  if (!data) return fail("Package not found.");
  refresh();
  return { ok: true, data: { packageId: data.id } };
}

export async function deleteCoachingPackage(packageId: string): Promise<ActionResult> {
  const who = await actor(["admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(packageId)) return fail("Package not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("coaching_packages").delete().eq("id", packageId).select("id");
  if (error?.code === "23503") return fail("This package has sessions. Unpublish it instead.");
  if (error) return dbError(error, "Could not delete the package.");
  if (!data?.length) return fail("Package not found.");
  refresh();
  return { ok: true };
}

/** FE-063. */
export async function setLearningPublished(contentId: string, published: boolean): Promise<ActionResult> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(contentId)) return fail("Content not found.");
  if (typeof published !== "boolean") return fail("Choose whether to publish.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("learning_content").update({ is_published: published }).eq("id", contentId).select("id");
  if (error) return dbError(error, "Could not update the content.");
  if (!data?.length) return fail("Content not found.");
  refresh();
  return { ok: true };
}

export async function deleteLearningContent(contentId: string): Promise<ActionResult> {
  const who = await actor(["admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(contentId)) return fail("Content not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("learning_content").delete().eq("id", contentId).select("id");
  if (error) return dbError(error, "Could not delete the content.");
  if (!data?.length) return fail("Content not found.");
  refresh();
  return { ok: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { actor } from "@/lib/actions/actor";
import { dbError, fail, type ActionResult } from "@/lib/actions/result";
import { isId, isObject, isOptionalId } from "@/lib/actions/validate";
import { createClient } from "@/lib/supabase/server";

const NOTIFICATION_EVENTS = [
  "general",
  "message",
  "application_status",
  "applicant",
  "interview",
  "candidate_ready",
  "review_decision",
  "hire",
  "job_order",
  "timesheet",
  "invoice",
  "reminder",
  "assessment",
  "task",
] as const;
export type NotificationEvent = (typeof NOTIFICATION_EVENTS)[number];
const MAX_MESSAGE_LENGTH = 5000;

function isEvent(value: string): value is NotificationEvent {
  return (NOTIFICATION_EVENTS as readonly string[]).includes(value);
}

/**
 * Seekers and employers write to Bria in their own thread (created on first use).
 * Staff reply in a given thread.
 */
export async function sendMessage(body: string, threadId?: string): Promise<ActionResult<{ threadId: string }>> {
  const who = await actor(["seeker", "client", "staff", "admin"]);
  if ("error" in who) return fail(who.error);
  const text = typeof body === "string" ? body.trim() : "";
  if (!text) return fail("Write a message first.");
  if (text.length > MAX_MESSAGE_LENGTH) return fail("Messages can be up to 5,000 characters.");

  const supabase = await createClient();
  let thread = threadId;
  switch (who.user.role) {
    case "seeker":
    case "client": {
      const { data, error } = await supabase.schema("api").rpc("ensure_my_thread");
      if (error || !data) return dbError(error, "Could not open your conversation.");
      thread = data;
      break;
    }
    case "staff":
    case "admin":
      if (!isId(thread)) return fail("Pick a conversation.");
      break;
    default: {
      const unreachable: never = who.user.role;
      return unreachable;
    }
  }

  const { error } = await supabase.from("messages").insert({ thread_id: thread, sender_id: who.user.id, body: text });
  if (error) return dbError(error, "Could not send the message.");
  revalidatePath("/", "layout");
  return { ok: true, data: { threadId: thread } };
}

export async function markThreadRead(threadId: string): Promise<ActionResult> {
  const who = await actor(["seeker", "client", "staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(threadId)) return fail("Conversation not found.");
  const supabase = await createClient();
  const { error } = await supabase.schema("api").rpc("mark_thread_read", { p_thread_id: threadId });
  if (error) return dbError(error);
  return { ok: true };
}

/** Marks the given notifications read, or all of them when no ids are passed. */
export async function markNotificationsRead(ids?: string[]): Promise<ActionResult<{ updated: number }>> {
  const who = await actor(["seeker", "client", "staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (ids != null) {
    if (!Array.isArray(ids) || ids.length > 500 || !ids.every(isId)) return fail("Those notifications are not valid.");
    if (ids.length === 0) return { ok: true, data: { updated: 0 } };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.schema("api").rpc("mark_notifications_read", { p_ids: ids ?? undefined });
  if (error) return dbError(error);
  revalidatePath("/", "layout");
  return { ok: true, data: { updated: data ?? 0 } };
}

export async function setNotificationPreferences(input: { muted: string[]; email: string[] }): Promise<ActionResult> {
  const who = await actor(["seeker", "client", "staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input) || !Array.isArray(input.muted) || !Array.isArray(input.email)) return fail("Pick your notification settings.");
  const muted = [...new Set(input.muted)];
  const email = [...new Set(input.email)];
  if (![...muted, ...email].every(isEvent)) return fail("Unknown notification type.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("notification_preferences")
    .upsert({ user_id: who.user.id, muted_events: muted, email_events: email }, { onConflict: "user_id" });
  if (error) return dbError(error);
  return { ok: true };
}

/** Staff: hand a conversation to a staff member (or back to the shared inbox with null). */
export async function assignThread(threadId: string, staffId: string | null): Promise<ActionResult> {
  const who = await actor(["staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(threadId)) return fail("Conversation not found.");
  if (!isOptionalId(staffId)) return fail("Pick a staff member.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("message_threads").update({ assigned_staff_id: staffId || null }).eq("id", threadId).select("id");
  if (error) return dbError(error);
  if (!data?.length) return fail("Conversation not found.");
  revalidatePath("/staff", "layout");
  revalidatePath("/admin", "layout");
  return { ok: true };
}

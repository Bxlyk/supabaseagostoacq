"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";

export type ActionResult = { ok: true } | { ok: false; error: string };

const INTERVIEW_FORMATS = ["phone", "video", "onsite"] as const;
type InterviewFormat = (typeof INTERVIEW_FORMATS)[number];

function isInterviewFormat(value: unknown): value is InterviewFormat {
  return typeof value === "string" && (INTERVIEW_FORMATS as readonly string[]).includes(value);
}

function refreshBackOffice() {
  revalidatePath("/staff", "layout");
  revalidatePath("/admin", "layout");
}

/** Sends an applicant to the employer's anonymous review queue. */
export async function submitApplicant(applicationId: string, recruiterNote?: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .schema("api")
    .rpc("staff_submit_candidate", { p_application_id: applicationId, p_recruiter_note: recruiterNote?.trim().slice(0, 2000) || undefined });
  if (error) return { ok: false, error: error.message };
  refreshBackOffice();
  return { ok: true };
}

export async function declineApplicant(applicationId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("applications").update({ status: "declined" }).eq("id", applicationId);
  if (error) return { ok: false, error: error.message };
  refreshBackOffice();
  return { ok: true };
}

export async function scheduleInterview(input: {
  applicationId: string;
  scheduledAt: string;
  durationMinutes: number;
  format: string;
  link: string;
}): Promise<ActionResult> {
  if (!isInterviewFormat(input.format)) return { ok: false, error: "Pick phone, video or onsite." };
  if (!Number.isFinite(Date.parse(input.scheduledAt))) return { ok: false, error: "Pick a time." };
  if (!(input.durationMinutes > 0)) return { ok: false, error: "Pick a length." };

  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Sign in again." };

  const supabase = await createClient();
  const { data: app, error: appError } = await supabase
    .from("applications")
    .select("id, seeker_id, job_order_id, job_orders(client_id)")
    .eq("id", input.applicationId)
    .maybeSingle();
  if (appError || !app) return { ok: false, error: "That application no longer exists." };

  const { error } = await supabase.from("interviews").insert({
    application_id: app.id,
    seeker_id: app.seeker_id,
    job_order_id: app.job_order_id,
    client_id: app.job_orders?.client_id ?? null,
    scheduled_at: new Date(input.scheduledAt).toISOString(),
    duration_minutes: input.durationMinutes,
    format: input.format,
    location_or_link: input.link.trim() || null,
    created_by: user.id,
  });
  if (error) return { ok: false, error: error.message };
  refreshBackOffice();
  return { ok: true };
}

export async function markNotificationsRead(): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Sign in again." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", user.id)
    .eq("is_read", false);
  if (error) return { ok: false, error: error.message };
  refreshBackOffice();
  return { ok: true };
}

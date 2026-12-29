import "server-only";
import { createClient } from "@/lib/supabase/server";
import { loadError } from "@/lib/seeker/unavailable";

export type TrackerStatus = "applied" | "reviewing" | "interview" | "offer" | "hired" | "declined" | "withdrawn";

export type TrackerApplication = {
  id: string;
  jobTitle: string;
  company: string;
  location: string | null;
  status: TrackerStatus;
  source: string;
  agosto: boolean;
  jobUrl: string | null;
  notes: string | null;
  appliedAt: string | null;
  statusChangedAt: string;
  reminder: { id: string; remindAt: string; note: string | null } | null;
};

export type TrackerInterview = {
  id: string;
  applicationId: string;
  scheduledAt: string;
  durationMinutes: number;
  format: string;
  locationOrLink: string | null;
  jobTitle: string;
  company: string;
};

export type TrackerData = {
  error: string | null;
  applications: TrackerApplication[];
  nextInterview: TrackerInterview | null;
};

const STATUSES: TrackerStatus[] = ["applied", "reviewing", "interview", "offer", "hired", "declined", "withdrawn"];

function isStatus(value: string | null): value is TrackerStatus {
  return Boolean(value && (STATUSES as string[]).includes(value));
}

export async function loadTracker(): Promise<TrackerData> {
  const supabase = await createClient();
  const [apps, reminders, interview] = await Promise.all([
    supabase
      .from("applications")
      .select("id, job_title, company, location, status, source, job_order_id, job_url, notes, applied_at, status_changed_at")
      .order("status_changed_at", { ascending: false }),
    supabase.from("application_reminders").select("id, application_id, remind_at, note, status").eq("status", "pending").order("remind_at", { ascending: true }),
    supabase
      .from("interviews")
      .select("id, scheduled_at, duration_minutes, format, location_or_link, application_id")
      .eq("status", "scheduled")
      .gte("scheduled_at", new Date().toISOString())
      .order("scheduled_at", { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);

  const firstError = apps.error ?? reminders.error ?? interview.error;
  if (firstError) return { error: loadError(firstError, "Could not load your applications."), applications: [], nextInterview: null };

  const reminderByApp = new Map<string, { id: string; remindAt: string; note: string | null }>();
  for (const row of reminders.data ?? []) {
    if (!reminderByApp.has(row.application_id)) {
      reminderByApp.set(row.application_id, { id: row.id, remindAt: row.remind_at, note: row.note });
    }
  }

  const applications = (apps.data ?? []).flatMap((row) => {
    if (!isStatus(row.status)) return [];
    return [
      {
        id: row.id,
        jobTitle: row.job_title,
        company: row.company,
        location: row.location,
        status: row.status,
        source: row.source,
        agosto: Boolean(row.job_order_id),
        jobUrl: row.job_url,
        notes: row.notes,
        appliedAt: row.applied_at,
        statusChangedAt: row.status_changed_at,
        reminder: reminderByApp.get(row.id) ?? null,
      },
    ];
  });

  let nextInterview: TrackerInterview | null = null;
  if (interview.data) {
    const application = applications.find((row) => row.id === interview.data?.application_id);
    nextInterview = {
      id: interview.data.id,
      applicationId: interview.data.application_id,
      scheduledAt: interview.data.scheduled_at,
      durationMinutes: interview.data.duration_minutes,
      format: interview.data.format,
      locationOrLink: interview.data.location_or_link,
      jobTitle: application?.jobTitle ?? "Interview",
      company: application?.company ?? "",
    };
  }

  return { error: null, applications, nextInterview };
}

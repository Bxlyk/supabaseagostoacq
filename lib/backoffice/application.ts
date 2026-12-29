import "server-only";
import type { ApplicationDetailData } from "@/components/space/backoffice/application-detail";
import { companyName, loadPeople } from "@/lib/backoffice/people";
import { createClient } from "@/lib/supabase/server";

export async function loadApplicationDetail(id: string, isAdmin: boolean): Promise<{ app: ApplicationDetailData | null; error: { message: string; code?: string } | null }> {
  const supabase = await createClient();
  const { data: a, error } = await supabase
    .from("applications")
    .select("id, seeker_id, job_order_id, job_match_id, job_title, company, status, notes, job_orders(client_id, title)")
    .eq("id", id)
    .maybeSingle();
  if (error || !a) return { app: null, error };
  const [people, profile, seeker, match, review, note, resume, history, interviews] = await Promise.all([
    loadPeople([a.seeker_id, a.job_orders?.client_id]),
    supabase.from("profiles").select("phone").eq("id", a.seeker_id).maybeSingle(),
    supabase.from("seeker_profiles").select("skills, redacted_resume_text, redacted_resume_path").eq("id", a.seeker_id).maybeSingle(),
    a.job_match_id
      ? supabase.from("job_matches").select("match_percentage, qualification_tag, must_have_hits, missing_keywords").eq("id", a.job_match_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase.from("candidate_reviews").select("id, decision, recruiter_note, client_note_to_bria, reviewed_at").eq("application_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("application_staff_notes").select("notes").eq("application_id", id).maybeSingle(),
    supabase.from("resumes").select("id, title, ai_score, file_path").eq("seeker_id", a.seeker_id).eq("is_primary", true).maybeSingle(),
    supabase.from("application_status_history").select("id, from_status, to_status, changed_at").eq("application_id", id).order("changed_at", { ascending: false }),
    supabase.from("interviews").select("id, scheduled_at, status, format").eq("application_id", id).order("scheduled_at", { ascending: false }),
  ]);
  const person = people.people.get(a.seeker_id);
  const r = review.data;
  return {
    error: people.error ?? profile.error ?? seeker.error ?? match.error ?? review.error ?? note.error ?? resume.error ?? history.error ?? interviews.error,
    app: {
      id: a.id,
      seekerId: a.seeker_id,
      name: person?.name ?? "Unknown",
      code: person?.code ?? "—",
      email: person?.email ?? "",
      phone: profile.data?.phone ?? null,
      title: a.job_orders?.title ?? a.job_title,
      company: a.job_orders ? companyName(people.people, a.job_orders.client_id) : a.company,
      jobOrderId: a.job_order_id,
      status: a.status ?? "applied",
      seekerNote: a.notes,
      staffNote: note.data?.notes ?? "",
      skills: seeker.data?.skills ?? [],
      match: match.data ? { percentage: match.data.match_percentage, tag: match.data.qualification_tag, hits: match.data.must_have_hits ?? [], gaps: match.data.missing_keywords ?? [] } : null,
      review: r ? { id: r.id, decision: r.decision ?? "pending", recruiterNote: r.recruiter_note, clientNote: r.client_note_to_bria, reviewedAt: r.reviewed_at } : null,
      redacted: seeker.data?.redacted_resume_text ?? null,
      hasRedactedFile: Boolean(seeker.data?.redacted_resume_path),
      resume: resume.data ? { id: resume.data.id, title: resume.data.title, score: resume.data.ai_score, hasFile: Boolean(resume.data.file_path) } : null,
      history: (history.data ?? []).map((h) => ({ id: h.id, from: h.from_status, to: h.to_status, at: h.changed_at })),
      interviews: (interviews.data ?? []).map((i) => ({ id: i.id, at: i.scheduled_at, status: i.status, format: i.format })),
      isAdmin,
    },
  };
}

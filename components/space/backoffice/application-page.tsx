import { notFound } from "next/navigation";
import { companyOf, nameOf } from "@/lib/backoffice/people";
import type { loadStaffApplication } from "@/lib/data/backoffice";
import { ApplicationDetail, type ApplicationDetailData } from "@/components/space/backoffice/application-detail";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { LoadError, StatusBadge } from "@/components/space/kit/page";

type Result = Awaited<ReturnType<typeof loadStaffApplication>>;

export function ApplicationPage({ result, isAdmin, back }: { result: Result; isAdmin: boolean; back: { href: string; label: string } }) {
  if (!result.ok) {
    if (result.error.endsWith("not found.")) notFound();
    return <div className="p-6"><LoadError message={result.error} /></div>;
  }
  const d = result.data;
  const a = d.application;
  if (!a) notFound();
  const r = d.review;
  const profile = d.profile;
  const app: ApplicationDetailData = {
    id: a.id,
    seekerId: a.seeker_id,
    name: nameOf(d.candidate),
    code: d.candidate?.candidateCode ?? "—",
    email: d.candidate?.email ?? "",
    phone: d.phone,
    title: d.jobOrder?.title ?? a.job_title,
    company: d.jobOrder ? companyOf(d.employer) : a.company,
    jobOrderId: a.job_order_id,
    status: a.status ?? "applied",
    seekerNote: a.notes,
    staffNote: d.staffNote ?? "",
    skills: profile?.skills ?? [],
    match: d.match ? { percentage: d.match.match_percentage, tag: d.match.qualification_tag, hits: d.match.must_have_hits ?? [], gaps: d.match.missing_keywords ?? [] } : null,
    review: r ? { id: r.id, decision: r.decision ?? "pending", recruiterNote: r.recruiter_note, clientNote: r.client_note_to_bria, reviewedAt: r.reviewed_at } : null,
    redacted: profile?.redacted_resume_text ?? null,
    hasRedactedFile: d.profile?.hasRedactedFile ?? false,
    resume: d.resume ? { id: d.resume.id, title: d.resume.title, score: d.resume.ai_score, hasFile: d.resume.hasFile } : null,
    history: d.history.map((h) => ({ id: h.id, from: h.from_status, to: h.to_status, at: h.changed_at })),
    interviews: d.interviews.map((i) => ({ id: i.id, at: i.scheduled_at, status: i.status, format: i.format })),
    isAdmin,
  };
  return (
    <BackOfficePage title={app.name} back={back} eyebrow={<StatusBadge status={app.status} />} description={`${app.title} at ${app.company}`}>
      <ApplicationDetail key={app.id} app={app} />
    </BackOfficePage>
  );
}

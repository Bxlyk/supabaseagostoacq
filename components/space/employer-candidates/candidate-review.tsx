"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Check, ExternalLink, FileText, MessageSquareText, X } from "lucide-react";
import { reviewCandidate } from "@/lib/actions/employer";
import { getRedactedResumeFile } from "@/lib/actions/employer-portal";
import { fileBlob } from "@/lib/download";
import type { EmployerCandidate } from "@/lib/employer/data";
import { formatDate } from "@/lib/format";
import { CandidateCard, CandidateTabs, SkillChips } from "@/components/space/candidate-profile/candidate-profile";
import { ActionButton, AreaField, FormError, useAction } from "@/components/space/kit/actions";
import { LinkButton } from "@/components/space/kit/link-button";
import { MatchRing } from "@/components/space/seeker-jobs/match-ring";
import { QualificationBadge } from "@/components/space/seeker-jobs/qualification-badge";
import { LabelValueCard, SectionHeader } from "@/components/space/user-profile-02/shared";

export function CandidateReview({ candidate: c }: { candidate: EmployerCandidate }) {
  const { pending, error, run } = useAction();
  const file = useAction();
  const [note, setNote] = useState("");
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  useEffect(() => () => {
    if (fileUrl) URL.revokeObjectURL(fileUrl);
  }, [fileUrl]);

  const decide = (decision: "yes" | "no") =>
    run(() => reviewCandidate(c.review_id, decision, note), {
      success: decision === "yes" ? `${c.candidate_code} approved. Bria will set up an interview.` : `${c.candidate_code} passed on.`,
    });

  const tone = c.qualification_tag === "Qualified" ? "stroke-mint" : c.qualification_tag === "Borderline" ? "stroke-chart-4" : "stroke-muted-foreground";

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex w-full flex-col gap-6 lg:flex-row">
      <CandidateCard
        code={c.candidate_code}
        role={c.job_title}
        subtitle={`Submitted ${formatDate(c.submitted_at)} · ${c.remaining} left to review`}
        avatar={
          c.match_percentage != null ? (
            <MatchRing value={c.match_percentage} label={`${c.match_percentage}% match`} size={76} stroke={7} className={tone} />
          ) : undefined
        }
      >
        {c.qualification_tag && (
          <div>
            <QualificationBadge tag={c.qualification_tag} />
          </div>
        )}
        <SkillChips label="Matching skills" items={c.matching_skills} />
        <SkillChips label="Gaps" items={c.skill_gaps} tone="gap" />
        <LabelValueCard label="Match" value={c.match_percentage != null ? `${c.match_percentage}% of the role's requirements` : "Not scored"} />
        <LinkButton href={`/employer/jobs/${c.job_order_id}`} variant="outline">
          View job order
        </LinkButton>
      </CandidateCard>

      <div className="flex min-w-0 flex-1 flex-col gap-6">

      <CandidateTabs
        tabs={[
          {
            id: "resume",
            label: "Resume",
            icon: FileText,
            content: (
              <div className="flex flex-col gap-6 p-5 sm:p-6">
                <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/40 p-4">
                  <SectionHeader title="Bria's note" description="Why this candidate was submitted." />
                  <p className="text-sm whitespace-pre-line">{c.recruiter_note || "No note for this candidate."}</p>
                </div>
                <div className="flex flex-col gap-3">
                  <SectionHeader title="Resume" description="Name and contact details are removed. Bria arranges interviews." />
                  {c.redacted_resume_text ? (
                    <p className="rounded-lg bg-muted/50 p-4 text-sm leading-relaxed whitespace-pre-line wrap-break-word">{c.redacted_resume_text}</p>
                  ) : (
                    <p className="text-sm text-muted-foreground">Bria hasn&apos;t added a redacted resume yet.</p>
                  )}
                  {c.has_redacted_file &&
                    (fileUrl ? (
                      <a href={fileUrl} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-brand">
                        Open resume file <ExternalLink className="size-4" />
                      </a>
                    ) : (
                      <ActionButton variant="outline" className="w-fit" pending={file.pending} onClick={() => file.run(() => getRedactedResumeFile(c.review_id), { then: (r) => setFileUrl(URL.createObjectURL(fileBlob(r.data))) })}>
                        <FileText /> Get resume file
                      </ActionButton>
                    ))}
                </div>
              </div>
            ),
          },
          {
            id: "next",
            label: "What happens next",
            icon: MessageSquareText,
            content: (
              <div className="flex flex-col gap-3 p-5 sm:p-6">
                <SectionHeader title="After your decision" description="Bria handles the follow-up." />
                <LabelValueCard label="Yes" value="Bria schedules an interview and adds it to your Interviews page." />
                <LabelValueCard label="No" value="The candidate leaves your queue and Bria keeps sourcing." />
              </div>
            ),
          },
        ]}
      />

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
        <SectionHeader title="Your decision" description="Bria will follow up either way." />
            <AreaField label="Note to Bria (optional)" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything Bria should know?" />
            <FormError message={error} />
            <div className="grid grid-cols-2 gap-2">
              <ActionButton variant="outline" className="h-10" disabled={pending} onClick={() => decide("no")}>
                <X /> No
              </ActionButton>
              <ActionButton className="h-10" pending={pending} onClick={() => decide("yes")}>
                <Check /> Yes
              </ActionButton>
            </div>
                </div>
      </div>
    </motion.div>
  );
}

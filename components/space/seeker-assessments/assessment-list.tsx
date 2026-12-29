"use client";

import Link from "next/link";
import { Brain, ClipboardCheck, Lightbulb } from "lucide-react";
import { startAssessment } from "@/lib/actions/assessments";
import { ASSESSMENT_TYPES, assessmentLabel } from "@/lib/assessments";
import { formatDate } from "@/lib/format";
import type { AssessmentAttempt } from "@/lib/seeker/assessments-data";
import { LinkButton } from "@/components/space/kit/link-button";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { ActionButton, FormError, useAction } from "@/components/space/kit/actions";
import { IconChip, Panel, StatusBadge } from "@/components/space/kit/page";
import { ScoreRing } from "@/components/space/seeker-practice/score-ring";

const ICONS = { skills: ClipboardCheck, problem_solving: Lightbulb, critical_thinking: Brain } as const;

export function AssessmentList({ attempts }: { attempts: AssessmentAttempt[] }) {
  const { pending, error, run, router } = useAction();
  const start = (type: string) => run(() => startAssessment(type), { then: (r) => router.push(`/app/assessments/${r.data.assessmentId}`) });

  return (
    <div className="flex flex-col gap-6">
      <FormError message={error} />
      <div className="grid gap-4 md:grid-cols-3">
        {ASSESSMENT_TYPES.map((type) => {
          const latest = attempts.find((a) => a.type === type.id);
          const open = latest?.status === "in_progress";
          return (
            <section key={type.id} aria-label={type.label} className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <IconChip icon={ICONS[type.id]} />
                {latest && !open && <ScoreRing value={latest.score} size={56} label={`${type.label} score`} />}
              </div>
              <div className="flex-1">
                <h2 className="text-lg font-semibold">{type.label}</h2>
                <p className="text-sm text-muted-foreground">{type.body}</p>
              </div>
              {latest?.retakeAt && <p className="num text-xs text-muted-foreground">Retake available {formatDate(latest.retakeAt)}</p>}
              <div className="flex flex-wrap gap-2">
                {open ? (
                  <LinkButton href={`/app/assessments/${latest.id}`}>
                    Resume
                  </LinkButton>
                ) : (
                  <>
                    <ActionButton onClick={() => start(type.id)} disabled={pending || Boolean(latest?.retakeAt)}>
                      {latest ? "Retake" : "Start"}
                    </ActionButton>
                    {latest && (
                      <LinkButton variant="outline" href={`/app/assessments/${latest.id}`}>
                        View result
                      </LinkButton>
                    )}
                  </>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <Panel eyebrow="History" title="Your attempts">
        {attempts.length === 0 ? (
          <EmptyState compact title="No assessments yet" description="Pick an assessment above. Your scores will show up here." />
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {attempts.map((a) => (
              <li key={a.id}>
                <Link href={`/app/assessments/${a.id}`} className="flex items-center gap-3 py-3 hover:text-brand">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{assessmentLabel(a.type)}</span>
                    <span className="text-xs text-muted-foreground">{formatDate(a.submittedAt ?? a.startedAt)}</span>
                  </span>
                  {a.score != null && <span className="num text-sm font-semibold">{a.score}%</span>}
                  <StatusBadge status={a.status} label={a.status === "submitted" ? "Grading" : undefined} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

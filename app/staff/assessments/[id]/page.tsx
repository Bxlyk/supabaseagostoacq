import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { assessmentLabel } from "@/lib/assessments";
import { requireRole } from "@/lib/auth/session";
import { loadPeople, personName } from "@/lib/backoffice/people";
import { formatDateTime, isUuid } from "@/lib/format";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { RegradeButton } from "@/components/space/backoffice/assessment-bank";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { Detail, LoadError, Panel, StatusBadge } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Assessment attempt" };

export default async function StaffAssessmentPage({ params }: PageProps<"/staff/assessments/[id]">) {
  await requireRole(["staff", "admin"]);
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const [attempt, detail] = await Promise.all([
    supabase.from("assessments").select("id, seeker_id, type, status, score, points, max_points, ai_feedback, started_at, submitted_at").eq("id", id).maybeSingle(),
    supabase.schema("api").rpc("staff_assessment_detail", { p_assessment_id: id }),
  ]);
  const a = attempt.data;
  if (!a) {
    if (attempt.error) return <div className="p-6"><LoadError message={loadError(attempt.error, "Could not load this assessment.")} /></div>;
    notFound();
  }
  const { people } = await loadPeople([a.seeker_id]);
  const questions = [...(detail.data ?? [])].sort((x, y) => x.sort_order - y.sort_order);
  return (
    <BackOfficePage
      title={personName(people, a.seeker_id)}
      description={`${assessmentLabel(a.type)} assessment · ${people.get(a.seeker_id)?.code ?? ""}`}
      back={{ href: "/staff/assessments", label: "Assessments" }}
      eyebrow={<StatusBadge status={a.status} />}
      actions={a.status === "submitted" ? <RegradeButton id={a.id} /> : undefined}
    >
      <LoadError message={loadError(detail.error, "Could not load the answers.")} />
      <Panel title="Result">
        <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Detail label="Score">{a.score ?? "—"}</Detail>
          <Detail label="Points">{a.points ?? "—"} / {a.max_points ?? "—"}</Detail>
          <Detail label="Started">{formatDateTime(a.started_at)}</Detail>
          <Detail label="Submitted">{formatDateTime(a.submitted_at)}</Detail>
        </dl>
        {a.ai_feedback && <p className="text-sm text-muted-foreground">{a.ai_feedback}</p>}
      </Panel>
      {questions.map((q, i) => (
        <Panel key={q.question_id} eyebrow={`Question ${i + 1} · ${q.points ?? "—"} / ${q.max_points} points`}>
          <p className="font-medium">{q.prompt}</p>
          {q.kind === "open" ? (
            <p className="rounded-xl bg-muted p-3 text-sm whitespace-pre-line">{typeof q.answer === "string" && q.answer ? q.answer : "No answer."}</p>
          ) : (
            <ul className="flex flex-col gap-1.5 text-sm">
              {(q.choices ?? []).map((c, j) => (
                <li key={j} className={cn("rounded-lg border px-3 py-2", j === q.correct_choice && "border-mint bg-mint/10", q.answer === j && j !== q.correct_choice && "border-destructive/40 bg-destructive/5")}>
                  {c}
                  {j === q.correct_choice && <span className="ml-2 text-xs text-[#04855f]">Correct</span>}
                  {q.answer === j && <span className="ml-2 text-xs text-muted-foreground">Chosen</span>}
                </li>
              ))}
            </ul>
          )}
          {q.feedback && <p className="text-sm text-muted-foreground">{q.feedback}</p>}
        </Panel>
      ))}
    </BackOfficePage>
  );
}

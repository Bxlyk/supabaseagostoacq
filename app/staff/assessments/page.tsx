import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { nameOf } from "@/lib/backoffice/people";
import { loadAssessmentBank } from "@/lib/data/admin";
import { AssessmentBank } from "@/components/space/backoffice/assessment-bank";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Assessments" };

export default async function StaffAssessmentsPage() {
  await requireRole(["staff", "admin"]);
  const result = await loadAssessmentBank();
  return (
    <BackOfficePage title="Assessments" description="Manage the question bank and review seeker attempts.">
      <LoadError message={result.ok ? null : result.error} />
      {result.ok && (
        <AssessmentBank
          questions={result.data.questions.map((q) => ({
            id: q.question_id,
            type: q.type,
            position: q.sort_order,
            kind: q.kind === "open" ? "open" : "multiple_choice",
            prompt: q.prompt,
            choices: q.choices ?? [],
            correct: q.correct_choice,
            rubric: q.rubric,
            points: q.points,
            active: q.is_active,
          }))}
          attempts={result.data.recent.map((a) => ({
            id: a.id,
            name: nameOf(a.candidate),
            code: a.candidate?.candidateCode ?? "",
            type: a.type,
            status: a.status,
            score: a.score,
            at: a.submitted_at ?? a.started_at,
          }))}
        />
      )}
    </BackOfficePage>
  );
}

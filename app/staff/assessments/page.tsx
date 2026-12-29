import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadPeople, personName } from "@/lib/backoffice/people";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { AssessmentBank } from "@/components/space/backoffice/assessment-bank";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Assessments" };

export default async function StaffAssessmentsPage() {
  await requireRole(["staff", "admin"]);
  const supabase = await createClient();
  const [bank, attempts] = await Promise.all([
    supabase.schema("api").rpc("staff_assessment_questions"),
    supabase.from("assessments").select("id, seeker_id, type, status, score, started_at, submitted_at").order("started_at", { ascending: false }).limit(100),
  ]);
  const rows = attempts.data ?? [];
  const { people, error: peopleError } = await loadPeople(rows.map((a) => a.seeker_id));
  const error = bank.error ?? attempts.error;
  return (
    <BackOfficePage title="Assessments" description="Manage the question bank and review seeker attempts.">
      <LoadError message={loadError(error ?? peopleError, "Could not load assessments.")} />
      {!error && (
        <AssessmentBank
          questions={(bank.data ?? []).map((q) => ({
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
          attempts={rows.map((a) => ({
            id: a.id,
            name: personName(people, a.seeker_id),
            code: people.get(a.seeker_id)?.code ?? "",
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

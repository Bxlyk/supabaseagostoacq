import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { isUuid } from "@/lib/format";
import { loadAssessment } from "@/lib/seeker/assessments-data";
import { LoadError } from "@/components/space/kit/page";
import { AssessmentAttemptView } from "@/components/space/seeker-assessments/assessment-attempt";

export const metadata: Metadata = { title: "Assessment" };

export default async function AssessmentPage({ params }: PageProps<"/app/assessments/[id]">) {
  await requireRole(["seeker"]);
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const data = await loadAssessment(id);
  if (data.error) return <LoadError message={data.error} />;
  if (!data.attempt) notFound();
  return <AssessmentAttemptView key={`${data.attempt.id}-${data.attempt.status}`} attempt={data.attempt} questions={data.questions} />;
}

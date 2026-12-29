import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadAssessments } from "@/lib/seeker/assessments-data";
import { LoadError, PageHeading } from "@/components/space/kit/page";
import { AssessmentList } from "@/components/space/seeker-assessments/assessment-list";
import { PracticeNav } from "@/components/space/seeker-practice/practice-nav";

export const metadata: Metadata = { title: "Assessments" };

export default async function AssessmentsPage() {
  await requireRole(["seeker"]);
  const data = await loadAssessments();
  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Assessments" description="Short tests that show what you're good at. Retake any test after 7 days." />
      <PracticeNav current="/app/assessments" />
      <LoadError message={data.error} />
      <AssessmentList attempts={data.attempts} />
    </div>
  );
}

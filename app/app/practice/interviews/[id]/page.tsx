import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { isUuid } from "@/lib/format";
import { loadPracticeSession } from "@/lib/seeker/practice-data";
import { LoadError } from "@/components/space/kit/page";
import { InterviewSession } from "@/components/space/seeker-practice/interview-session";

export const metadata: Metadata = { title: "Mock interview" };

export default async function MockInterviewPage({ params }: PageProps<"/app/practice/interviews/[id]">) {
  await requireRole(["seeker"]);
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const data = await loadPracticeSession(id);
  if (data.error) return <LoadError message={data.error} />;
  if (!data.session) notFound();
  return <InterviewSession key={`${data.session.id}-${data.session.status}`} session={data.session} answers={data.answers} past={data.past} />;
}

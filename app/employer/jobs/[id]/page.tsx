import type { Metadata } from "next";
import { ComingSoon } from "@/components/space/portal-shell/coming-soon";

export const metadata: Metadata = { title: "Job order" };

export default function EmployerJobDetailPage() {
  return <ComingSoon title="Job order" description="This job order page will land with the employer jobs screen." backHref="/employer/jobs" />;
}

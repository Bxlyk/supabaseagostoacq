import type { Metadata } from "next";
import { ComingSoon } from "@/components/space/portal-shell/coming-soon";

export const metadata: Metadata = { title: "Job orders" };

export default function EmployerJobsPage() {
  return <ComingSoon title="Job orders" description="Open roles and the new job order form will land here next." backHref="/employer/candidates" />;
}

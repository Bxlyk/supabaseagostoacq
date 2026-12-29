import type { Metadata } from "next";
import { ComingSoon } from "@/components/space/portal-shell/coming-soon";

export const metadata: Metadata = { title: "Interviews" };

export default function EmployerInterviewsPage() {
  return <ComingSoon title="Interviews" description="Scheduled interviews will land here next." backHref="/employer/candidates" />;
}

import type { Metadata } from "next";
import { ComingSoon } from "@/components/space/portal-shell/coming-soon";

export const metadata: Metadata = { title: "AI job board" };

export default function JobsPage() {
  return <ComingSoon title="AI job board" description="Matches to your resume and target role, with tailor-and-apply." backHref="/app" />;
}

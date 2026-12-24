import type { Metadata } from "next";
import { ComingSoon } from "@/components/space/portal-shell/coming-soon";

export const metadata: Metadata = { title: "Resume builder" };

export default function ResumePage() {
  return <ComingSoon title="Resume builder" description="Score, fixes and versions of your resume." backHref="/app" />;
}

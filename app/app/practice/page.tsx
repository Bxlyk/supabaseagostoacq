import type { Metadata } from "next";
import { ComingSoon } from "@/components/space/portal-shell/coming-soon";

export const metadata: Metadata = { title: "Practice" };

export default function PracticePage() {
  return <ComingSoon title="Practice" description="Mock interviews and assessments will land here next." backHref="/app" />;
}

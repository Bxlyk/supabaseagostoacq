import type { Metadata } from "next";
import { ComingSoon } from "@/components/space/portal-shell/coming-soon";

export const metadata: Metadata = { title: "Mock interview" };

export default function PracticePage() {
  return <ComingSoon title="Mock interview" description="Practice role-specific questions and get scored feedback." backHref="/app" />;
}

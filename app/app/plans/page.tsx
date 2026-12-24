import type { Metadata } from "next";
import { ComingSoon } from "@/components/space/portal-shell/coming-soon";

export const metadata: Metadata = { title: "Plans & coaching" };

export default function PlansPage() {
  return <ComingSoon title="Plans & coaching" description="Free and Premium plans and 1:1 coaching packages." backHref="/app" />;
}

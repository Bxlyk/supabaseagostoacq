import type { Metadata } from "next";
import { ComingSoon } from "@/components/space/portal-shell/coming-soon";

export const metadata: Metadata = { title: "Application tracker" };

export default function TrackerPage() {
  return <ComingSoon title="Application tracker" description="Every application from apply to offer, in one place." backHref="/app" />;
}

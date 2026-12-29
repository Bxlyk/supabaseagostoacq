import type { Metadata } from "next";
import { ComingSoon } from "@/components/space/portal-shell/coming-soon";

export const metadata: Metadata = { title: "Plans & coaching" };

export default function PlansPage() {
  return (
    <ComingSoon
      title="Plans & coaching"
      description="Plan details are ready. Checkout stays off until payments are turned on."
      backHref="/app"
    />
  );
}

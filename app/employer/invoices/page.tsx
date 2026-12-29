import type { Metadata } from "next";
import { ComingSoon } from "@/components/space/portal-shell/coming-soon";

export const metadata: Metadata = { title: "Invoices" };

export default function EmployerInvoicesPage() {
  return <ComingSoon title="Invoices" description="Sent invoices and timesheets will land here next." backHref="/employer/candidates" />;
}

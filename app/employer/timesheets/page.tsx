import type { Metadata } from "next";
import { ComingSoon } from "@/components/space/portal-shell/coming-soon";

export const metadata: Metadata = { title: "Timesheets" };

export default function EmployerTimesheetsPage() {
  return <ComingSoon title="Timesheets" description="Timesheet review will land with invoices." backHref="/employer/invoices" />;
}

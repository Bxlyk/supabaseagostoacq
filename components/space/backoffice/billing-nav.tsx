import { SubNav } from "@/components/space/kit/page";

export function StaffBillingNav({ current }: { current: string }) {
  return (
    <SubNav
      current={current}
      items={[
        { href: "/staff/timesheets", label: "Timesheets" },
        { href: "/staff/invoices", label: "Invoices" },
      ]}
    />
  );
}

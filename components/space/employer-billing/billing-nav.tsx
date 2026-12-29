import { SubNav } from "@/components/space/kit/page";

export function BillingNav({ current }: { current: string }) {
  return (
    <SubNav
      current={current}
      items={[
        { href: "/employer/invoices", label: "Invoices" },
        { href: "/employer/timesheets", label: "Timesheets" },
      ]}
    />
  );
}

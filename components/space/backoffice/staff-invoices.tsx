"use client";

import { Send } from "lucide-react";
import { sendInvoice } from "@/lib/actions/employer";
import type { Invoice } from "@/lib/invoices";
import { ActionButton, FormError, useAction } from "@/components/space/kit/actions";
import { InvoiceTable } from "@/components/space/table-02/invoice-table";

function SendInvoice({ invoice }: { invoice: Invoice }) {
  const { pending, error, run } = useAction();
  return (
    <div className="flex flex-col gap-2 border-t pt-4">
      <p className="text-sm text-muted-foreground">Sending shows this invoice to {invoice.client} and notifies them.</p>
      <FormError message={error} />
      <ActionButton className="w-fit" pending={pending} onClick={() => run(() => sendInvoice(invoice.id), { success: "Invoice sent." })}>
        <Send /> Send invoice
      </ActionButton>
    </div>
  );
}

export function StaffInvoices({ invoices }: { invoices: Invoice[] }) {
  return <InvoiceTable invoices={invoices} jobHref="/staff/job-orders" actions={(i) => (i.status === "draft" ? <SendInvoice invoice={i} /> : null)} />;
}

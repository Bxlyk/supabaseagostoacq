"use client";

import { useState } from "react";
import { saveCompanyProfile } from "@/lib/actions/employer-portal";
import { ActionButton, FormError, TextField, useAction } from "@/components/space/kit/actions";
import { Panel } from "@/components/space/kit/page";

export type CompanyProfile = { companyName: string; industry: string; companySize: string; website: string; billingEmail: string };

export function CompanyProfileForm({ initial }: { initial: CompanyProfile }) {
  const { pending, error, run } = useAction();
  const [form, setForm] = useState(initial);
  const set = (key: keyof CompanyProfile) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  return (
    <Panel title="Company profile">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveCompanyProfile(form), { success: "Company profile saved." });
        }}
      >
        <TextField label="Company name" required maxLength={200} value={form.companyName} onChange={set("companyName")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Industry" maxLength={120} value={form.industry} onChange={set("industry")} />
          <TextField label="Company size" maxLength={40} placeholder="50–200" value={form.companySize} onChange={set("companySize")} />
          <TextField label="Website" type="url" placeholder="https://" maxLength={500} value={form.website} onChange={set("website")} />
          <TextField label="Billing email" type="email" maxLength={320} value={form.billingEmail} onChange={set("billingEmail")} />
        </div>
        <FormError message={error} />
        <ActionButton type="submit" pending={pending} className="w-fit">
          Save company profile
        </ActionButton>
      </form>
    </Panel>
  );
}

"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import { saveAccountProfile, type AccountFormState } from "@/lib/account/actions";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SectionHeader, TabFooter } from "@/components/space/user-profile-01/shared";
import type { AccountSettingsData } from "@/components/space/account-settings/types";

const fieldClass = "h-11 lg:h-9 dark:border-border dark:bg-background";

function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function AccountProfileForm({ data }: { data: AccountSettingsData }) {
  const [state, formAction, pending] = useActionState<AccountFormState, FormData>(saveAccountProfile, {});
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    if (state.ok) toast.success("Profile saved");
    if (state.error) toast.error(state.error);
  }, [state]);

  const discard = () => {
    setFormKey((k) => k + 1);
    toast.info("Changes discarded");
  };

  return (
    <form key={formKey} action={formAction}>
      <div className="flex flex-col gap-5 p-6">
        <SectionHeader title="Personal info" description="Shown to your team in the back office. Employers never see it." />
        <div className="flex flex-col gap-6 sm:flex-row">
          <Field label="Full name" htmlFor="full_name">
            <Input id="full_name" name="full_name" defaultValue={data.fullName} required autoComplete="name" className={fieldClass} />
          </Field>
          <Field label="Email" htmlFor="email" hint="Used to sign in. Ask an admin to change it.">
            <Input id="email" value={data.email} readOnly disabled className={fieldClass} />
          </Field>
        </div>
        <div className="flex flex-col gap-6 sm:flex-row">
          <Field label="Phone" htmlFor="phone">
            <Input id="phone" name="phone" type="tel" defaultValue={data.phone} autoComplete="tel" className={fieldClass} />
          </Field>
          <Field label="Location" htmlFor="location">
            <Input id="location" name="location" defaultValue={data.location} placeholder="City, State" className={fieldClass} />
          </Field>
        </div>
      </div>
      <TabFooter note={`Signed in as ${data.roleLabel}.`}>
        <Button type="button" variant="outline" onClick={discard} className="h-11 cursor-pointer rounded-lg px-4 lg:h-9">
          Discard
        </Button>
        <Button type="submit" disabled={pending} className="h-11 cursor-pointer rounded-lg px-4 hover:bg-primary/80 lg:h-9">
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </TabFooter>
    </form>
  );
}

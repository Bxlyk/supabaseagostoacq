"use client";

import { useActionState, useEffect } from "react";
import { changePassword, type AccountFormState } from "@/lib/account/actions";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SectionHeader, TabFooter } from "@/components/space/user-profile-01/shared";

export function PasswordForm({ email }: { email: string }) {
  const [state, formAction, pending] = useActionState<AccountFormState, FormData>(changePassword, {});

  useEffect(() => {
    if (state.ok) toast.success("Password updated");
    if (state.error) toast.error(state.error);
  }, [state]);

  return (
    <form key={state.savedAt ?? 0} action={formAction}>
      <div className="flex flex-col gap-5 border-b border-border p-6">
        <SectionHeader title="Password" description={`You sign in as ${email}.`} />
        <div className="flex flex-col gap-6 sm:flex-row">
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor="password">New password</Label>
            <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="h-11 lg:h-9" />
          </div>
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor="confirm">Confirm new password</Label>
            <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required className="h-11 lg:h-9" />
          </div>
        </div>
      </div>
      <TabFooter note="At least 8 characters.">
        <Button type="submit" disabled={pending} className="h-11 cursor-pointer rounded-lg px-4 hover:bg-primary/80 lg:h-9">
          {pending ? "Updating…" : "Update password"}
        </Button>
      </TabFooter>
    </form>
  );
}

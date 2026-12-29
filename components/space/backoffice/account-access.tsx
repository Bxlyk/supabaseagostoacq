"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { inviteStaff, setAccountActive } from "@/lib/actions/accounts";
import { ActionButton, AreaField, TextField, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";

export function InviteStaff() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ActionButton onClick={() => setOpen(true)}>
        <UserPlus />
        Invite staff
      </ActionButton>
      {open && <InviteDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function InviteDialog({ onClose }: { onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  return (
    <FormDialog
      title="Invite staff"
      description="They get an email to set a password and join the recruiting back office."
      onClose={onClose}
      submitLabel="Send invite"
      pending={pending}
      error={error}
      onSubmit={() => run(() => inviteStaff({ email, fullName }), { success: `Invite sent to ${email.trim()}.`, then: onClose })}
    >
      <TextField label="Name" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} required />
      <TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={320} required />
    </FormDialog>
  );
}

export function AccountAccessButton({ userId, name, deactivated, size = "sm" }: { userId: string; name: string; deactivated: boolean; size?: "sm" | "default" }) {
  const [open, setOpen] = useState(false);
  const label = deactivated ? "Reactivate" : "Deactivate";
  return (
    <>
      <ActionButton size={size} variant="outline" aria-label={`${label} ${name}`} onClick={() => setOpen(true)}>
        {label}
      </ActionButton>
      {open && <AccessDialog userId={userId} name={name} deactivated={deactivated} onClose={() => setOpen(false)} />}
    </>
  );
}

function AccessDialog({ userId, name, deactivated, onClose }: { userId: string; name: string; deactivated: boolean; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [reason, setReason] = useState("");
  const label = deactivated ? "Reactivate" : "Deactivate";
  return (
    <FormDialog
      title={`${label} ${name}?`}
      description={deactivated ? "They can sign in and use their account again." : "They are signed out everywhere and lose access until an admin reactivates the account. Their records stay."}
      onClose={onClose}
      submitLabel={label}
      pending={pending}
      error={error}
      onSubmit={() => run(() => setAccountActive(userId, deactivated, reason), { success: `${name} is ${deactivated ? "active again" : "deactivated"}.`, then: onClose })}
    >
      <AreaField label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
    </FormDialog>
  );
}

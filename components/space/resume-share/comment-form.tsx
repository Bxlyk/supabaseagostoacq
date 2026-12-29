"use client";

import { useState, useTransition } from "react";
import { commentOnSharedResume } from "@/lib/actions/seeker-tools";
import { ActionButton, AreaField, FormError, TextField } from "@/components/space/kit/actions";

/** Posts feedback without refreshing the page, so each visit counts one view. */
export function ShareCommentForm({ token, owner }: { token: string; owner: string }) {
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string[]>([]);
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          try {
            const r = await commentOnSharedResume(token, name, body);
            if (!r.ok) return setError(r.error);
            setSent((s) => [...s, body.trim()]);
            setBody("");
          } catch {
            setError("Could not post your comment. Try again.");
          }
        });
      }}
    >
      <p className="text-sm text-muted-foreground">Only {owner} sees your comments.</p>
      {sent.map((s, i) => (
        <p key={i} role="status" className="rounded-xl bg-mint/10 p-3 text-sm">
          <span className="block text-xs font-medium text-[#04855f]">Comment sent</span>
          {s}
        </p>
      ))}
      <TextField label="Your name" maxLength={80} required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
      <AreaField label="Comment" maxLength={2000} required value={body} onChange={(e) => setBody(e.target.value)} />
      <FormError message={error} />
      <ActionButton type="submit" pending={pending} disabled={!name.trim() || !body.trim()}>
        Send comment
      </ActionButton>
    </form>
  );
}

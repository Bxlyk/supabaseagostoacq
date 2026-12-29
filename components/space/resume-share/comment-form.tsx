"use client";

import { useState, useTransition } from "react";
import { commentOnSharedResume } from "@/lib/actions/seeker-tools";
import { formatDateTime } from "@/lib/format";
import type { SharedComment } from "@/lib/resume/share";
import { ActionButton, AreaField, FormError, TextField } from "@/components/space/kit/actions";

/** Posts feedback without refreshing the page, so each visit counts one view. */
export function ShareCommentForm({ token, owner, comments = null }: { token: string; owner: string; comments?: SharedComment[] | null }) {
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
      <p className="text-sm text-muted-foreground">
        {comments ? `Anyone with this link can see open comments until ${owner} resolves them.` : `Only ${owner} sees your comments.`}
      </p>
      {comments && comments.length > 0 && (
        <ul aria-label="Earlier comments" className="flex max-h-80 flex-col gap-2 overflow-y-auto">
          {comments.map((c, i) => (
            <li key={`${c.at}-${i}`} className="rounded-xl bg-muted/60 p-3 text-sm">
              <p className="font-medium wrap-break-word">
                {c.author} <span className="text-xs font-normal text-muted-foreground">{formatDateTime(c.at)}</span>
              </p>
              <p className="whitespace-pre-line wrap-break-word">{c.body}</p>
            </li>
          ))}
        </ul>
      )}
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

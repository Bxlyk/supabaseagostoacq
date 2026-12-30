"use client";

import { useState } from "react";
import Link from "next/link";
import { Keyboard, Mic, Play } from "lucide-react";
import { startMockInterview } from "@/lib/actions/seeker-tools";
import { formatDate } from "@/lib/format";
import type { JobOption, PracticeSession } from "@/lib/seeker/practice-data";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { ActionButton, FormError, SelectField, TextField, useAction } from "@/components/space/kit/actions";
import { AiNote, Panel, StatusBadge } from "@/components/space/kit/page";
import { ScoreRing } from "@/components/space/seeker-practice/score-ring";

export function PracticeHub({
  sessions,
  targetTitle,
  jobs,
  remaining,
  initialJob,
}: {
  sessions: PracticeSession[];
  targetTitle: string;
  jobs: JobOption[];
  remaining: number | null;
  initialJob: string;
}) {
  const { pending, error, run, router } = useAction();
  const preset = jobs.find((job) => job.value === initialJob);
  const [job, setJob] = useState(preset?.value ?? "");
  const [role, setRole] = useState(preset?.title ?? targetTitle);
  const [count, setCount] = useState("5");
  const [mode, setMode] = useState<"text" | "voice">("text");

  const start = () => {
    const [kind, id] = job.split(":");
    run(
      () =>
        startMockInterview({
          roleTitle: role,
          questionCount: Number(count),
          mode,
          jobMatchId: kind === "match" ? id : undefined,
          applicationId: kind === "app" ? id : undefined,
        }),
      { then: (result) => router.push(`/app/practice/interviews/${result.data.sessionId}`) },
    );
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
      <Panel eyebrow="Mock interview" title="Start a practice session">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            start();
          }}
        >
          {jobs.length > 0 && (
            <SelectField
              label="Practice for a job (optional)"
              value={job}
              onChange={(event) => {
                const next = jobs.find((j) => j.value === event.target.value);
                setJob(event.target.value);
                if (next) setRole(next.title);
              }}
              options={[{ value: "", label: "Any role" }, ...jobs]}
            />
          )}
          <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
            <TextField label="Role" value={role} onChange={(event) => setRole(event.target.value)} placeholder="Warehouse Lead" required minLength={2} maxLength={200} />
            <SelectField label="Questions" value={count} onChange={(event) => setCount(event.target.value)} options={["3", "5", "8", "10"]} />
          </div>
          <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Answer mode">
            {(
              [
                { id: "text", label: "Type answers", icon: Keyboard },
                { id: "voice", label: "Use voice", icon: Mic },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={mode === option.id}
                onClick={() => setMode(option.id)}
                className={cn(
                  "flex min-h-11 cursor-pointer flex-col items-center gap-2 rounded-2xl border p-4 text-sm font-medium transition-colors",
                  mode === option.id ? "border-dashed border-foreground bg-foreground/5" : "border-border text-muted-foreground hover:border-foreground/40",
                )}
              >
                <option.icon className="size-5" />
                {option.label}
              </button>
            ))}
          </div>
          <FormError message={error} />
          <div className="flex flex-wrap items-center gap-3">
            <ActionButton type="submit" pending={pending} className="h-11 px-6">
              {!pending && <Play />}
              Start interview
            </ActionButton>
            {remaining != null && (
              <span className="num text-xs text-muted-foreground">
                {remaining} left this month ·{" "}
                <Link href="/app/plans" className="inline-flex min-h-11 min-w-11 items-center justify-center text-brand">
                  Plans
                </Link>
              </span>
            )}
          </div>
          <AiNote />
        </form>
      </Panel>

      <Panel eyebrow="Past sessions" title="Your interviews">
        {sessions.length === 0 ? (
          <EmptyState compact title="No practice yet" description="Start your first mock interview to see scores and feedback here." />
        ) : (
          <ul className="flex flex-col gap-2">
            {sessions.map((session) => (
              <li key={session.id}>
                <Link href={`/app/practice/interviews/${session.id}`} className="flex items-center gap-3 rounded-2xl border border-border p-3 hover:bg-muted">
                  <ScoreRing value={session.score} size={48} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{session.roleTitle}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(session.startedAt)} · {session.questionCount} questions
                    </span>
                  </span>
                  <StatusBadge status={session.status} label={session.status === "in_progress" ? "Resume" : undefined} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

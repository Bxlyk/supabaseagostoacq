"use client";

import { LinkButton } from "@/components/space/kit/link-button";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Loader2, Lock, Mic, Minus, Plus, RotateCcw, Sparkles, Square } from "lucide-react";
import { deleteMockInterview, finishMockInterview, saveInterviewAnswer } from "@/lib/actions/seeker-tools";
import { gradeInterviewAnswer, type AnswerFeedbackResult } from "@/lib/actions/seeker-workspace";
import { formatDate } from "@/lib/format";
import type { PracticeAnswer, PracticeSession } from "@/lib/seeker/practice-data";
import { useDictation } from "@/hooks/use-dictation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { ConfirmDialog } from "@/components/space/dialog-block-08/confirm-dialog";
import { StepCard, StepDone, StepList, StepProgress } from "@/components/space/forms-06/step-card";
import { ActionButton, FormError, useAction } from "@/components/space/kit/actions";
import { AiNote, PageHeading, Panel } from "@/components/space/kit/page";
import { ScoreRing } from "@/components/space/seeker-practice/score-ring";

function AnswerFeedback({ feedback }: { feedback: NonNullable<PracticeAnswer["feedback"]> }) {
  return (
    <div className="flex flex-col gap-2 text-sm">
      {feedback.feedback && <p>{feedback.feedback}</p>}
      {feedback.strengths.map((s) => (
        <p key={s} className="flex gap-2">
          <Plus className="mt-0.5 size-4 shrink-0 rounded-full bg-mint/15 p-0.5 text-mint-ink" />
          {s}
        </p>
      ))}
      {feedback.improvements.map((s) => (
        <p key={s} className="flex gap-2">
          <Minus className="mt-0.5 size-4 shrink-0 rounded-full bg-chart-3/20 p-0.5 text-[#9a6200]" />
          {s}
        </p>
      ))}
    </div>
  );
}

function ScoreChip({ score }: { score: number }) {
  return <span className="num rounded-full bg-mint/10 px-3 py-1 text-sm text-mint-ink">{score} / 100</span>;
}

export function InterviewSession({ session, answers: loaded, past }: { session: PracticeSession; answers: PracticeAnswer[]; past: PracticeSession[] }) {
  const { pending, error, run, call, router } = useAction();
  const [graded, setGraded] = useState<Record<string, AnswerFeedbackResult>>({});
  const answers = loaded.map((a) => (graded[a.id] ? { ...a, graded: true, score: graded[a.id].score, feedback: graded[a.id] } : a));
  const finished = session.status !== "in_progress";
  const firstOpen = answers.findIndex((a) => !a.graded);
  const [index, setIndex] = useState(firstOpen < 0 ? 0 : firstOpen);
  const [direction, setDirection] = useState(1);
  const [drafts, setDrafts] = useState<Record<string, string>>(() => Object.fromEntries(answers.map((a) => [a.id, a.answer])));
  const [saved, setSaved] = useState<Record<string, string>>(() => Object.fromEntries(answers.map((a) => [a.id, a.answer])));
  const current = answers[index];
  const previousFeedback = answers
    .slice(0, index)
    .reverse()
    .find((answer) => answer.graded && answer.feedback);

  const dictation = useDictation(
    (text) => {
      if (!current) return;
      setDrafts((d) => ({ ...d, [current.id]: `${d[current.id] ?? ""} ${text}`.trim() }));
    },
    (message) => toast.error(message),
  );

  const saveCurrent = async () => {
    if (!current || current.graded) return { ok: true as const };
    const value = drafts[current.id] ?? "";
    if (value === saved[current.id]) return { ok: true as const };
    const result = await saveInterviewAnswer(current.id, value);
    if (result.ok) setSaved((s) => ({ ...s, [current.id]: value }));
    return result;
  };

  const go = (next: number) => {
    dictation.stop();
    run(saveCurrent, {
      then: () => {
        setDirection(next > index ? 1 : -1);
        setIndex(next);
      },
    });
  };

  const grade = () => {
    if (!current) return;
    dictation.stop();
    const value = drafts[current.id] ?? "";
    run(() => gradeInterviewAnswer(current.id, value), {
      success: (result) => `Answer scored ${result.data.score}%.`,
      then: (result) => {
        setSaved((s) => ({ ...s, [current.id]: value }));
        setGraded((g) => ({ ...g, [current.id]: result.data }));
      },
    });
  };

  const finish = () => {
    dictation.stop();
    run(
      async () => {
        const result = await saveCurrent();
        if (!result.ok) return result;
        return finishMockInterview(session.id);
      },
      { success: (result) => `Session scored ${result.data.score}%.` },
    );
  };

  const answered = answers.map((a) => Boolean((drafts[a.id] ?? "").trim()));
  const remove = (
    <ConfirmDialog
      title="Delete this practice session?"
      name={session.roleTitle}
      impact={[{ label: "Answers", count: answers.length }]}
      onConfirm={async () => {
        const result = await call(() => deleteMockInterview(session.id), "Session deleted.");
        if (result) router.push("/app/practice");
        return Boolean(result);
      }}
    />
  );

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <PageHeading
        back={{ href: "/app/practice", label: "Practice" }}
        backClassName={finished ? undefined : "max-lg:hidden"}
        className={finished ? undefined : "max-lg:gap-2"}
        eyebrow={<span className="num text-xs tracking-widest uppercase">Mock interview · {session.roleTitle}</span>}
        title={finished ? "Your feedback" : `Question ${index + 1} of ${answers.length}`}
        actions={
          finished ? (
            remove
          ) : (
            <ActionButton variant="outline" onClick={finish} disabled={pending || !answered.some(Boolean)}>
              <Square className="size-3.5" />
              End session
            </ActionButton>
          )
        }
      />
      {!finished && <StepProgress states={answered} current={index} />}
      <FormError message={error} />

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex min-w-0 flex-col gap-4 sm:gap-6">
          {finished ? (
            <>
              <StepDone
                title={session.score != null ? `${session.score}%` : "Session complete"}
                description={session.feedback}
                rows={[
                  { label: "Role", value: session.roleTitle },
                  { label: "Questions", value: answers.length },
                  { label: "Finished", value: formatDate(session.completedAt) },
                ]}
              >
                <LinkButton variant="outline" href="/app/practice" className="rounded-full px-5">
                  <RotateCcw className="size-3.5" />
                  Practice again
                </LinkButton>
              </StepDone>
              <AiNote>Feedback is generated on the server by the placeholder model for now.</AiNote>
              {answers.map((a) => (
                <Panel key={a.id} eyebrow={`Question ${a.position}`} title={a.question} action={a.score != null ? <ScoreChip score={a.score} /> : null}>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Lock className="size-3" /> Answer locked
                  </p>
                  <p className="rounded-2xl bg-muted p-3 text-sm whitespace-pre-wrap">{a.answer || "No answer."}</p>
                  {a.feedback && <AnswerFeedback feedback={a.feedback} />}
                </Panel>
              ))}
            </>
          ) : current ? (
            <>
            <StepCard
              step={index + 1}
              total={answers.length}
              direction={direction}
              eyebrow="Interview question"
              title={current.question}
              hint="Tip: use situation, action, result. End with a number."
              pending={pending}
              nextLabel={index === answers.length - 1 ? "Get feedback" : "Save & next"}
              nextDisabled={index === answers.length - 1 && !answered.some(Boolean)}
              onBack={() => go(index - 1)}
              onNext={() => (index === answers.length - 1 ? finish() : go(index + 1))}
              hideMeter
              hideActions
            />
              <form
                className="flex flex-col gap-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!pending && !(index === answers.length - 1 && !answered.some(Boolean))) {
                    if (index === answers.length - 1) finish();
                    else go(index + 1);
                  }
                }}
              >
                <Label htmlFor="answer" className="text-base font-semibold">
                  Your answer
                </Label>
                <Textarea
                  id="answer"
                  rows={4}
                  maxLength={10000}
                  disabled={current.graded}
                  value={drafts[current.id] ?? ""}
                  onChange={(event) => setDrafts((d) => ({ ...d, [current.id]: event.target.value }))}
                  placeholder="Tell the story in a few sentences."
                  className="min-h-20 rounded-3xl border-border bg-card px-4 py-3 shadow-none focus-visible:ring-1 sm:min-h-36"
                />
                {!current.graded && (
                  <div className="flex flex-wrap items-center gap-2 max-lg:pr-16">
                    {index > 0 && (
                      <Button type="button" variant="outline" onClick={() => go(index - 1)} disabled={pending} className="h-11 cursor-pointer rounded-full px-5">
                        <ArrowLeft className="size-3.5" />
                        Back
                      </Button>
                    )}
                    {dictation.supported && (
                      <Button
                        type="button"
                        variant={dictation.listening ? "destructive" : "outline"}
                        onClick={dictation.listening ? dictation.stop : dictation.start}
                        className="h-11 w-fit cursor-pointer rounded-full px-5"
                      >
                        <Mic />
                        {dictation.listening ? "Stop listening" : "Answer by voice"}
                      </Button>
                    )}
                    <Button
                      type="submit"
                      disabled={pending || (index === answers.length - 1 && !answered.some(Boolean))}
                      className="ml-auto h-11 cursor-pointer rounded-full bg-foreground px-5 text-background hover:bg-foreground/80 disabled:cursor-not-allowed"
                    >
                      {index === answers.length - 1 ? "Get feedback" : "Save & next"}
                      {pending ? <Loader2 className="size-3.5 animate-spin" /> : <ArrowRight className="size-3.5" />}
                    </Button>
                  </div>
                )}
                {current.graded && (
                  <div className="flex items-center justify-between gap-2 max-lg:pr-16">
                    <Button type="button" variant="outline" onClick={() => go(index - 1)} disabled={index === 0 || pending} className="h-11 cursor-pointer rounded-full px-5 disabled:cursor-not-allowed">
                      <ArrowLeft className="size-3.5" />
                      Back
                    </Button>
                    <Button
                      type="submit"
                      disabled={pending || (index === answers.length - 1 && !answered.some(Boolean))}
                      className="h-11 cursor-pointer rounded-full bg-foreground px-5 text-background hover:bg-foreground/80 disabled:cursor-not-allowed"
                    >
                      {index === answers.length - 1 ? "Get feedback" : "Save & next"}
                      {pending ? <Loader2 className="size-3.5 animate-spin" /> : <ArrowRight className="size-3.5" />}
                    </Button>
                  </div>
                )}
                {current.graded ? (
                  <div className="flex flex-col gap-3 rounded-2xl border border-border p-4" aria-live="polite">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Lock className="size-3" /> Answer locked
                      </p>
                      {current.score != null && <ScoreChip score={current.score} />}
                    </div>
                    {current.feedback && <AnswerFeedback feedback={current.feedback} />}
                    <AiNote>Feedback is generated on the server by the placeholder model for now.</AiNote>
                  </div>
                ) : (
                  <>
                    <ActionButton variant="outline" className="h-11 w-fit" disabled={pending || !answered[index]} onClick={grade}>
                      <Sparkles /> Score this answer
                    </ActionButton>
                    {!dictation.supported && session.mode === "voice" && <p className="text-xs text-muted-foreground">Voice input isn&apos;t supported in this browser. Type your answer instead.</p>}
                    <p className="hidden text-xs text-muted-foreground sm:block">Scoring an answer locks it. Answers you skip are scored when you finish.</p>
                  </>
                )}
              </form>
            </>
          ) : (
            <Panel title="This session has no questions">{remove}</Panel>
          )}
          {previousFeedback?.feedback && (
            <Panel
              eyebrow={`Feedback on Q${previousFeedback.position}`}
              action={previousFeedback.score != null ? <ScoreChip score={previousFeedback.score} /> : null}
            >
              <AnswerFeedback feedback={previousFeedback.feedback} />
            </Panel>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Panel eyebrow="This session">
            <StepList
              items={answers.map((a, i) => ({ id: a.id, label: a.question, done: answered[i], score: a.score != null ? `${a.score}%` : null }))}
              current={finished ? -1 : index}
              onSelect={finished || pending ? undefined : go}
            />
            {!finished && <div>{remove}</div>}
          </Panel>
          {past.length > 0 && (
            <Panel eyebrow="Past sessions">
              <ul className="flex flex-col gap-3">
                {past.map((p) => (
                  <li key={p.id}>
                    <Link href={`/app/practice/interviews/${p.id}`} className="flex items-center gap-3">
                      <ScoreRing value={p.score} size={44} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{p.roleTitle}</span>
                        <span className="text-xs text-muted-foreground">
                          {formatDate(p.startedAt)} · {p.questionCount} questions
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}

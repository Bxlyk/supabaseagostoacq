"use client";

import type { ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const EASE = [0.65, 0, 0.35, 1] as const;

const stepVariants = {
  initial: (dir: number) => ({ x: dir > 0 ? 24 : -24, opacity: 0 }),
  animate: { x: 0, opacity: 1, pointerEvents: "auto" as const, transition: { duration: 0.35, ease: EASE } },
  exit: (dir: number) => ({ x: dir > 0 ? -24 : 24, opacity: 0, pointerEvents: "none" as const, transition: { duration: 0.25, ease: EASE } }),
};

/** One-question-at-a-time card promoted from Space `forms-06`. */
export function StepCard({
  step,
  total,
  direction,
  eyebrow,
  title,
  hint,
  children,
  pending,
  nextLabel,
  nextDisabled,
  onBack,
  onNext,
  hideMeter = false,
  hideActions = false,
}: {
  step: number;
  total: number;
  direction: number;
  eyebrow: string;
  title: string;
  hint?: string;
  children?: ReactNode;
  pending?: boolean;
  nextLabel?: string;
  nextDisabled?: boolean;
  onBack: () => void;
  onNext: () => void;
  hideMeter?: boolean;
  hideActions?: boolean;
}) {
  return (
    <Card className={cn("relative gap-0 border border-border p-0 ring-0", hideMeter ? "rounded-3xl bg-linear-to-br from-muted via-background to-accent/40" : "rounded-2xl bg-background")}>
      {!hideMeter && (
        <div className="absolute top-6 right-6 z-10 flex size-12 shrink-0 items-center justify-center sm:top-8 sm:right-8">
          <svg viewBox="0 0 36 36" className="absolute inset-0 size-full -rotate-90" aria-hidden>
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-muted" />
            <motion.circle
              cx="18"
              cy="18"
              r="15.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              className="text-mint-ink"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: step / Math.max(total, 1) }}
              transition={{ duration: 0.4, ease: EASE }}
            />
          </svg>
          <span className="font-mono text-xs font-medium text-foreground tabular-nums">{String(step).padStart(2, "0")}</span>
        </div>
      )}
      <CardContent className="flex flex-col gap-6 overflow-hidden p-5 sm:gap-8 sm:p-8">
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <motion.form
            key={step}
            custom={direction}
            variants={stepVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            onSubmit={(event) => {
              event.preventDefault();
              if (!hideActions && !pending && !nextDisabled) onNext();
            }}
            className="flex flex-col gap-5 sm:gap-8"
          >
            <div className={cn("flex flex-col gap-3", hideMeter ? "gap-3" : "pt-10 sm:pt-0 sm:pr-16")}>
              <p className="num text-[11px] font-medium tracking-widest text-muted-foreground uppercase">{eyebrow}</p>
              <h2 className={cn("font-semibold tracking-tight text-foreground", hideMeter ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl")}>{title}</h2>
              {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
            </div>
            {children ? <div>{children}</div> : null}
            {!hideActions && (
              <div className="flex items-center justify-between gap-2">
                <Button type="button" variant="outline" onClick={onBack} disabled={step === 1 || pending} className="h-11 cursor-pointer rounded-full px-5 disabled:cursor-not-allowed">
                  <ArrowLeft className="size-3.5" />
                  Back
                </Button>
                <motion.div whileTap={{ scale: 0.97 }} transition={{ duration: 0.2, ease: EASE }}>
                  <Button type="submit" disabled={pending || nextDisabled} className="h-11 cursor-pointer rounded-full bg-foreground px-5 text-background hover:bg-foreground/80 disabled:cursor-not-allowed">
                    {nextLabel ?? (step === total ? "Submit" : "Continue")}
                    {pending ? <Loader2 className="size-3.5 animate-spin" /> : <ArrowRight className="size-3.5" />}
                  </Button>
                </motion.div>
              </div>
            )}
          </motion.form>
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}

export function ChoiceOption({
  selected,
  label,
  marker,
  group,
  onSelect,
}: {
  selected: boolean;
  label: string;
  marker: string;
  group: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "relative flex cursor-pointer items-center gap-3 overflow-hidden rounded-xl border p-4 text-left text-sm font-medium transition-colors",
        selected ? "border-dashed border-foreground text-foreground" : "border-border text-muted-foreground hover:border-foreground/40",
      )}
    >
      {selected && <motion.div layoutId={group} className="absolute inset-0 bg-foreground/5" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
      <span className={cn("relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs", selected && "border-foreground bg-foreground text-background")}>
        {selected ? <Check className="size-3.5" /> : marker}
      </span>
      <span className="relative z-10">{label}</span>
    </button>
  );
}

/** Success panel from `forms-06`. */
export function StepDone({ title, description, rows, children }: { title: string; description?: string | null; rows: { label: string; value: ReactNode }[]; children?: ReactNode }) {
  return (
    <Card className="relative gap-0 rounded-2xl border border-border bg-background p-0 ring-0">
      <CardContent className="p-6 sm:p-8">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE }} className="relative flex flex-col items-center gap-6 py-4 text-center">
          <motion.div initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.1 }} className="relative z-10 flex size-12 items-center justify-center">
            <motion.span initial={{ scale: 1, opacity: 0.6 }} animate={{ scale: 1.6, opacity: 0 }} transition={{ duration: 1.6, repeat: 2, ease: "easeOut", delay: 0.3 }} className="absolute inset-0 rounded-full border border-mint/50" />
            <div className="flex size-12 items-center justify-center rounded-full bg-mint text-mint-foreground">
              <Check className="size-6" />
            </div>
          </motion.div>
          <div className="relative z-10 flex w-full flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <p className="text-3xl font-semibold tracking-tight text-foreground">{title}</p>
              {description && <p className="mx-auto max-w-md text-sm text-muted-foreground">{description}</p>}
            </div>
            <div className="mx-auto w-full max-w-sm divide-y divide-border rounded-xl border border-border bg-muted/30 text-left">
              {rows.map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                  <span className="shrink-0 text-muted-foreground">{row.label}</span>
                  <span className="text-right font-medium text-foreground wrap-break-word">{row.value}</span>
                </div>
              ))}
            </div>
          </div>
          {children && <div className="relative z-10 flex flex-wrap justify-center gap-2">{children}</div>}
        </motion.div>
      </CardContent>
    </Card>
  );
}

/** Segmented progress and question list for a session. */
export function StepProgress({ states, current }: { states: boolean[]; current: number }) {
  return (
    <div className="flex gap-1.5" aria-hidden>
      {states.map((done, i) => (
        <span key={i} className={cn("h-1.5 flex-1 rounded-full", done ? "bg-mint" : i === current ? "bg-mint/40" : "bg-border")} />
      ))}
    </div>
  );
}

export function StepList({
  items,
  current,
  onSelect,
}: {
  items: { id: string; label: string; done: boolean; score?: string | null }[];
  current: number;
  onSelect?: (index: number) => void;
}) {
  return (
    <ol className="flex flex-col gap-1">
      {items.map((item, i) => (
        <li key={item.id}>
          <button
            type="button"
            disabled={!onSelect}
            onClick={() => onSelect?.(i)}
            aria-current={i === current ? "step" : undefined}
            className={cn("flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm enabled:cursor-pointer enabled:hover:bg-muted", i === current && "bg-mint/10")}
          >
            <span className={cn("num flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px]", item.done ? "border-mint bg-mint text-mint-foreground" : "border-border text-muted-foreground")}>
              {item.done ? <Check className="size-3.5" /> : i + 1}
            </span>
            <span className="line-clamp-1 flex-1">{item.label}</span>
            {item.score && <span className="num text-xs text-muted-foreground">{item.score}</span>}
          </button>
        </li>
      ))}
    </ol>
  );
}

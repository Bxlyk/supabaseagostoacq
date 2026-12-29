"use client";

import { useId, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import NumberFlow from "@number-flow/react";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

const EASE = [0.65, 0, 0.35, 1] as const;

const stepVariants = {
  initial: (dir: number) => ({ x: dir > 0 ? 24 : -24, opacity: 0 }),
  animate: { x: 0, opacity: 1, pointerEvents: "auto" as const, transition: { duration: 0.35, ease: EASE } },
  exit: (dir: number) => ({ x: dir > 0 ? -24 : 24, opacity: 0, pointerEvents: "none" as const, transition: { duration: 0.25, ease: EASE } }),
};

export type IntakeStep = { eyebrow: string; title: string; valid: boolean; content: ReactNode };

/** Promoted `forms-07`: guided intake with animated steps and a success summary. */
export function IntakeForm({
  steps,
  submitLabel,
  pending,
  error,
  onSubmit,
  done,
}: {
  steps: IntakeStep[];
  submitLabel: string;
  pending: boolean;
  error: string | null;
  onSubmit: () => void;
  done?: { title: string; description: string; rows: { label: string; value: string | null | undefined }[]; actions: ReactNode } | null;
}) {
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState(0);
  const total = steps.length;
  const current = steps[step - 1];

  const goNext = () => {
    if (!current.valid || pending) return;
    if (step < total) {
      setDirection(1);
      setStep((s) => s + 1);
    } else onSubmit();
  };

  return (
    <div className="w-full max-w-2xl">
      <Card className="gap-0 rounded-2xl border border-border bg-background p-0 ring-0">
        <CardContent className="flex flex-col gap-6 p-5 sm:p-8">
          {!done && (
            <div className="flex items-center justify-end">
              <span className="flex shrink-0 items-center font-mono text-xs text-muted-foreground tabular-nums">
                <NumberFlow value={step} format={{ minimumIntegerDigits: 2 }} />
                <span className="mx-1">/</span>0{total}
              </span>
            </div>
          )}
          <AnimatePresence mode="wait" initial={false} custom={direction}>
            {done ? (
              <motion.div
                key="success"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0, pointerEvents: "auto" }}
                exit={{ opacity: 0, x: -24, pointerEvents: "none" }}
                transition={{ duration: 0.35, ease: EASE }}
                className="relative flex flex-col items-center gap-6 overflow-hidden py-8 text-center"
              >
                <motion.div
                  initial={{ scale: 0, rotate: -45 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.1 }}
                  className="relative z-10 flex size-12 items-center justify-center"
                >
                  <motion.span
                    initial={{ scale: 1, opacity: 0.6 }}
                    animate={{ scale: 1.6, opacity: 0 }}
                    transition={{ duration: 1.6, repeat: 2, ease: "easeOut", delay: 0.3 }}
                    className="absolute inset-0 rounded-full border border-foreground/30"
                  />
                  <div className="flex size-12 items-center justify-center rounded-full bg-foreground text-background">
                    <Check className="size-6" />
                  </div>
                </motion.div>
                <div className="relative z-10 flex flex-col gap-1.5">
                  <p className="text-3xl font-semibold tracking-tight text-foreground">{done.title}</p>
                  <p className="mx-auto max-w-sm text-sm text-muted-foreground">{done.description}</p>
                </div>
                <div className="relative z-10 w-full max-w-sm divide-y divide-border rounded-xl border border-border bg-muted/30 text-left">
                  {done.rows
                    .filter((r) => r.value)
                    .map((row) => (
                      <div key={row.label} className="flex flex-col justify-between gap-1 px-4 py-3 text-sm sm:flex-row sm:items-start sm:gap-3">
                        <span className="shrink-0 text-muted-foreground">{row.label}</span>
                        <span className="font-medium wrap-break-word text-foreground sm:text-right">{row.value}</span>
                      </div>
                    ))}
                </div>
                <div className="relative z-10 flex flex-wrap justify-center gap-2">{done.actions}</div>
              </motion.div>
            ) : (
              <motion.form
                key={step}
                custom={direction}
                variants={stepVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                onSubmit={(e) => {
                  e.preventDefault();
                  goNext();
                }}
                className="flex flex-col gap-6"
              >
                <div className="flex flex-col gap-3">
                  <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">{current.eyebrow}</p>
                  <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{current.title}</h2>
                </div>
                <div className="flex flex-col gap-4">{current.content}</div>
                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                )}
                <div className="flex items-center justify-between">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setDirection(-1);
                      setStep((s) => Math.max(1, s - 1));
                    }}
                    disabled={step === 1 || pending}
                    className="h-10 cursor-pointer rounded-full px-6 disabled:cursor-not-allowed"
                  >
                    <ArrowLeft className="size-3.5" />
                    Back
                  </Button>
                  <motion.div whileTap={current.valid ? { scale: 0.97 } : undefined} transition={{ duration: 0.2, ease: EASE }}>
                    <Button
                      type="submit"
                      disabled={!current.valid || pending}
                      className="h-10 cursor-pointer rounded-full bg-foreground px-6 text-background hover:bg-foreground/80 disabled:cursor-not-allowed"
                    >
                      {pending && <Loader2 className="animate-spin" />}
                      {step === total ? submitLabel : "Continue"}
                      <ArrowRight className="size-3.5" />
                    </Button>
                  </motion.div>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </CardContent>
      </Card>
    </div>
  );
}

export function IntakeChoices({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  className?: string;
}) {
  const uid = useId();
  return (
    <div className="flex flex-col gap-2">
      <span id={uid} className="text-sm font-medium">
        {label}
      </span>
      <RadioGroup aria-labelledby={uid} value={value} onValueChange={(v) => onChange(String(v))} className={cn("grid gap-3 sm:grid-cols-2", className)}>
        {options.map((option) => {
          const checked = value === option.value;
          return (
            <Label
              key={option.value}
              htmlFor={`${uid}-${option.value}`}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-all",
                checked ? "border-dashed border-primary bg-primary/5" : "border-solid border-border hover:bg-muted/20",
              )}
            >
              <RadioGroupItem id={`${uid}-${option.value}`} value={option.value} />
              <span className="text-sm font-medium text-foreground">{option.label}</span>
            </Label>
          );
        })}
      </RadioGroup>
    </div>
  );
}

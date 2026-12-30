"use client";

import { LinkButton } from "@/components/space/kit/link-button";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion, type Variants } from "motion/react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { cn } from "@/lib/utils";

type EmptyAction = { label: string; icon?: ReactNode; onClick?: () => void; href?: string };

const EASE = [0.16, 1, 0.3, 1] as const;

const containerVariants: Variants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.14,
      delayChildren: 0.05,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: EASE },
  },
};

// Rows continuously cycle through these 3 depth slots (back, mid, front).
// Every ROTATE_MS a new row arrives at the front and the oldest recedes
// out the back, the same pointer + AnimatePresence pattern as SetupSteps
// in animated-list-02, just applied to a receding card stack.
const ROW_COUNT = 6;
const ROTATE_MS = 1500;

const EmptyStateIllustration = () => {
  const reduceMotion = useReducedMotion();
  const [pointer, setPointer] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = setInterval(() => {
      setPointer((prev) => (prev + 1) % ROW_COUNT);
    }, ROTATE_MS);
    return () => clearInterval(timer);
  }, [reduceMotion]);

  const visible = [
    (pointer + ROW_COUNT - 1) % ROW_COUNT,
    pointer,
    (pointer + 1) % ROW_COUNT,
  ];

  return (
    <div className="relative mx-auto h-24 w-56">
      <AnimatePresence initial={false}>
        {visible.map((id, i) => {
          const isFront = i === 2;
          const isMid = i === 1;

          return (
            <motion.div
              key={id}
              initial={{ y: 40, opacity: 0, scale: 0.92 }}
              animate={{
                y: (2 - i) * -12,
                scale: isFront ? 1 : isMid ? 0.96 : 0.9,
                opacity: isFront ? 1 : isMid ? 0.85 : 0.65,
              }}
              exit={{ y: -36, opacity: 0, scale: 0.82 }}
              transition={{ duration: 0.7, ease: EASE }}
              className={cn(
                "absolute inset-x-0 bottom-0 flex h-14 items-center gap-3 rounded-2xl border px-4 transition-colors duration-500",
                isFront
                  ? "border-border bg-card shadow-sm"
                  : isMid
                    ? "border-border/60 bg-muted/50"
                    : "border-border/40 bg-muted/30",
              )}
            >
              <div className="size-8 shrink-0 rounded-lg bg-muted-foreground/20" />
              <div className="flex-1 space-y-2">
                <div className="h-2.5 w-full rounded-full bg-muted-foreground/20" />
                <div className="h-2.5 w-2/3 rounded-full bg-muted-foreground/20" />
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};

/** Space `empty-state-03` (No Data Yet), promoted with real actions. */
export function EmptyState({
  title,
  description,
  action,
  compact,
}: {
  title: string;
  description: string;
  action?: EmptyAction;
  compact?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.1 });
  const reduceMotion = useReducedMotion();

  return (
    <div className={cn("w-full rounded-3xl border border-border bg-card", compact ? "py-8" : "py-12 sm:py-16")}>
      <div className="mx-auto w-full max-w-md px-4">
        <motion.div ref={ref} variants={containerVariants} initial={reduceMotion ? "show" : "hidden"} animate={isInView || reduceMotion ? "show" : "hidden"}>
          <Empty className="border-none p-0">
            <EmptyHeader className="gap-6">
              <motion.div variants={itemVariants}>
                <EmptyMedia variant="default">
                  <EmptyStateIllustration />
                </EmptyMedia>
              </motion.div>
              <motion.div variants={itemVariants} className="flex flex-col gap-2">
                <EmptyTitle className={cn("font-medium text-card-foreground", compact ? "text-lg" : "text-2xl")}>{title}</EmptyTitle>
                <EmptyDescription>{description}</EmptyDescription>
              </motion.div>
            </EmptyHeader>
            {action && (
              <motion.div variants={itemVariants} className="w-full">
                <EmptyContent>
                  <motion.div whileHover={reduceMotion ? undefined : { scale: 1.03 }} whileTap={reduceMotion ? undefined : { scale: 0.97 }} transition={{ duration: 0.2, ease: EASE }} className="inline-flex">
                    {action.href ? (
                      <LinkButton href={action.href} className="cursor-pointer rounded-full px-4 hover:bg-primary/80">
                        {action.icon}
                        {action.label}
                      </LinkButton>
                    ) : (
                      <Button type="button" onClick={action.onClick} className="cursor-pointer rounded-full px-4 hover:bg-primary/80">
                        {action.icon}
                        {action.label}
                      </Button>
                    )}
                  </motion.div>
                </EmptyContent>
              </motion.div>
            )}
          </Empty>
        </motion.div>
      </div>
    </div>
  );
}

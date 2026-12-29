"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  AnimatePresence,
  motion,
  useInView,
  type Variants,
} from "motion/react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { cn } from "@/lib/utils";
import { Plus, Upload } from "lucide-react";

interface EmptyStateAction {
  label: string;
  icon?: ReactNode;
  onClick?: () => void;
}

interface EmptyStateProps {
  title?: string;
  description?: string;
  primaryAction?: EmptyStateAction;
  secondaryAction?: EmptyStateAction;
}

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
  const [pointer, setPointer] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setPointer((prev) => (prev + 1) % ROW_COUNT);
    }, ROTATE_MS);
    return () => clearInterval(timer);
  }, []);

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

const EmptyState = ({
  title = "No data yet",
  description = "Get started by adding your first record. You can add one manually or import a file to populate this list.",
  primaryAction = {
    label: "Add data",
    icon: <Plus className="size-4" />,
  },
  secondaryAction = {
    label: "Import CSV",
    icon: <Upload className="size-4" />,
  },
}: EmptyStateProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.2 });

  return (
    <div className="w-full py-16 sm:py-24">
      <div className="mx-auto w-full max-w-md px-4">
        <motion.div
          ref={ref}
          variants={containerVariants}
          initial="hidden"
          animate={isInView ? "show" : "hidden"}
        >
          <Empty className="border-none p-0">
            <EmptyHeader className="gap-6">
              <motion.div variants={itemVariants}>
                <EmptyMedia variant="default">
                  <EmptyStateIllustration />
                </EmptyMedia>
              </motion.div>
              <motion.div
                variants={itemVariants}
                className="flex flex-col gap-2"
              >
                <EmptyTitle className="text-2xl font-medium text-card-foreground">
                  {title}
                </EmptyTitle>
                <EmptyDescription>{description}</EmptyDescription>
              </motion.div>
            </EmptyHeader>
            <motion.div variants={itemVariants} className="w-full">
              <EmptyContent>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {primaryAction && (
                    <motion.div
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      transition={{ duration: 0.2, ease: EASE }}
                      className="inline-flex"
                    >
                      <Button
                        onClick={primaryAction.onClick}
                        className="cursor-pointer hover:bg-primary/80"
                      >
                        {primaryAction.icon}
                        {primaryAction.label}
                      </Button>
                    </motion.div>
                  )}
                  {secondaryAction && (
                    <motion.div
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      transition={{ duration: 0.2, ease: EASE }}
                      className="inline-flex"
                    >
                      <Button
                        variant="outline"
                        onClick={secondaryAction.onClick}
                        className="cursor-pointer"
                      >
                        {secondaryAction.icon}
                        {secondaryAction.label}
                      </Button>
                    </motion.div>
                  )}
                </div>
              </EmptyContent>
            </motion.div>
          </Empty>
        </motion.div>
      </div>
    </div>
  );
};

export default EmptyState;

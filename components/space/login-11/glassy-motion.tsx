"use client";

import { useEffect } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";

export const easeOut =[0.22, 1, 0.36, 1] as const;

export type Mood = { type: "idle" | "type" | "nope" | "yay" | "jump"; id: number };

const moodAnimations = {
  idle: {},
  type: { y: [0, -4, 0], scale: [1, 1.03, 1] },
  nope: { x: [0, -6, 6, -3, 3, 0] },
  yay: { y: [0, -14, 0], rotateY: [0, 360], scale: [1, 1.06, 1] },
  // Arc used while gliding between the two panels.
  jump: {
    y: [0, -72, 0],
    scale: [1, 1.08, 1],
  },
};

/**
 * Glassy 3D mascot. It shares a layoutId between the left and right panel,
 * so moving it from one slot to the other glides across the card. It also
 * tilts toward the cursor, floats, and reacts to the form.
 */
export const GlassyMascot = ({
  mood,
  entrance,
}: {
  mood: Mood;
  entrance?: boolean;
}) => {
  const reduce = useReducedMotion();
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 70, damping: 20, mass: 0.6 });
  const smoothY = useSpring(pointerY, { stiffness: 70, damping: 20, mass: 0.6 });
  const rotateY = useTransform(smoothX, [-1, 1], [-10, 10]);
  const rotateX = useTransform(smoothY, [-1, 1], [7, -7]);

  useEffect(() => {
    if (reduce) return;
    const onMove = (event: PointerEvent) => {
      pointerX.set((event.clientX / window.innerWidth) * 2 - 1);
      pointerY.set((event.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduce, pointerX, pointerY]);

  return (
    <motion.div
      layoutId="glassy-mascot"
      transition={{ layout: { duration: 0.9, ease: [0.45, 0, 0.25, 1] } }}
      whileHover={reduce ? undefined : { scale: 1.06 }}
      className="relative z-50 flex size-28 shrink-0 items-center justify-center"
      style={{ perspective: 600 }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 rounded-full bg-[radial-gradient(closest-side,var(--color-primary),transparent)] opacity-20"
      />
      <motion.div
        style={reduce ? undefined : { rotateX, rotateY }}
        className="relative size-full"
      >
        <motion.div
          className="size-full"
          initial={
            reduce || !entrance ? false : { opacity: 0, scale: 0.4, y: 24 }
          }
          animate={
            reduce
              ? { opacity: 1 }
              : { opacity: 1, scale: 1, y: [0, -5, 0] }
          }
          transition={{
            opacity: { duration: 0.5 },
            scale: { type: "spring", stiffness: 110, damping: 20 },
            y: { duration: 5, repeat: Infinity, ease: "easeInOut" },
          }}
        >
          <motion.div
            key={`${mood.type}-${mood.id}`}
            className="size-full"
            animate={reduce ? undefined : moodAnimations[mood.type]}
            transition={
              mood.type === "jump"
                ? { duration: 1.1, ease: "easeInOut" }
                : { duration: 0.8, ease: easeOut }
            }
          >
            <img
              src="https://images.shadcnspace.com/assets/profiles/glossy-dot.webp"
              alt="glossy dot mascot"
              width={112}
              height={112}
              draggable={false}
              className="size-full scale-125 object-contain select-none"
            />
          </motion.div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
};

/** Green glass cube that replaces the OTP boxes once the code is verified. */
export const GlassCube = () => {
  const reduce = useReducedMotion();

  return (
    <motion.div
      className="flex h-16 items-center justify-center"
      initial={reduce ? false : { opacity: 0, scale: 0.2, rotate: -40 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      exit={{ opacity: 0, scale: 0.2 }}
      transition={{ type: "spring", stiffness: 120, damping: 20 }}
    >
      <motion.div
        className="relative size-14 overflow-hidden rounded-2xl border bg-linear-to-br from-primary to-primary/40 shadow-lg"
        animate={reduce ? undefined : { y: [0, -4, 0], rotate: [-3, 3, -3] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      >
        <span className="absolute top-1.5 left-1.5 h-2 w-7 rounded-full bg-background/60" />
        <span className="absolute right-1 bottom-1 size-4 rounded-full bg-background/30" />
      </motion.div>
    </motion.div>
  );
};


type ShowcasePanelProps = {
  /** Small label above the panel. */
  eyebrow: string;
  title: string;
  description: string;
  /** Slot where the mascot rests. */
  children?: React.ReactNode;
};

export const ShowcasePanel = ({
  eyebrow,
  title,
  description,
  children,
}: ShowcasePanelProps) => (
  <div className="relative flex min-h-136 flex-col justify-between gap-6 rounded-3xl border-8 border-background bg-transparent lg:rounded-r-none p-4 text-white sm:p-6 lg:p-8">
    {/* Transparent window: the page background animation shows through here */}

    <div className="relative flex items-center gap-4">
      <p className="text-xs font-medium tracking-widest uppercase">
        {eyebrow}
      </p>
      <span className="h-px w-24 bg-white/60" />
    </div>

    {/* The mascot rests here */}
    <div className="relative flex flex-1 items-end justify-start pl-3">
      {children}
    </div>

    <motion.div
      className="relative flex flex-col gap-4"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, delay: 0.3, ease: easeOut }}
    >
      <p className="text-4xl leading-tight font-medium sm:text-5xl">
        {title}
      </p>
      <p className="max-w-sm text-sm text-white/80">{description}</p>
    </motion.div>
  </div>
);
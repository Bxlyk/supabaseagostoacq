"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { GlassyMascot, ShowcasePanel, type Mood } from "@/components/space/login-11/glassy-motion";
import { InterferenceRibbons } from "@/components/space/login-11/interference-ribbons";

/** Agosto mint, brand blue and the leaf green from the ACQ mark. */
const BRAND_RIBBON = ["#07be8a", "#0040ff", "#6fbf3a"];

const MascotContext = createContext<(type: Mood["type"]) => void>(() => {});

/** Lets the auth forms make the mascot react (typing, error, success). */
export const useMascot = () => useContext(MascotContext);

// login-11 frame: ribbon background, transparent showcase panel with the mascot, form panel on the right
export function AuthFrame({ children }: { children: ReactNode }) {
  const [mood, setMood] = useState<Mood>({ type: "idle", id: 0 });
  const react = useCallback((type: Mood["type"]) => setMood((prev) => ({ type, id: prev.id + 1 })), []);

  return (
    <MascotContext.Provider value={react}>
      <section className="relative flex min-h-screen w-full bg-neutral-950 p-8">
        {/* The left panel is transparent, so it shows this same animation. */}
        <InterferenceRibbons colors={BRAND_RIBBON} />

        <div className="relative grid w-full flex-1 lg:grid-cols-2">
          <ShowcasePanel
            eyebrow="Agosto Acquisitions"
            title="Find the job. Fill the role."
            description="AI job search tools for seekers and anonymous candidate review for employers, backed by Bria Agosto's HR consulting team."
          >
            <GlassyMascot mood={mood} entrance />
          </ShowcasePanel>

          <div className="flex flex-col items-center justify-between gap-6 rounded-3xl bg-background p-6 lg:rounded-l-none sm:px-12 sm:py-8 max-lg:mt-2">
            {children}
          </div>
        </div>
      </section>
    </MascotContext.Provider>
  );
}

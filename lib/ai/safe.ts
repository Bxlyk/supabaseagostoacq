import "server-only";
import { getAiProvider } from "@/lib/ai";
import type { AiProvider } from "@/lib/ai/types";

export const AI_UNAVAILABLE = "The AI assistant is unavailable right now. Try again shortly.";

/** Runs one AI call and returns null when the provider fails. */
export async function tryAi<T>(run: (ai: AiProvider) => Promise<T>): Promise<T | null> {
  try {
    return await run(getAiProvider());
  } catch (e) {
    console.error("AI provider failed", e instanceof Error ? e.message : e);
    return null;
  }
}

/** A whole score from 0 to 100. */
export function clampScore(value: number): number {
  return Number.isFinite(value) ? Math.min(Math.max(Math.round(value), 0), 100) : 0;
}

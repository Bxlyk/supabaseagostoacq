import "server-only";
import { placeholderProvider } from "@/lib/ai/placeholder";
import type { AiProvider } from "@/lib/ai/types";

export type { AiProvider } from "@/lib/ai/types";

const AI_PROVIDERS = ["placeholder"] as const;
type AiProviderName = (typeof AI_PROVIDERS)[number];

function providerName(): AiProviderName {
  const value = process.env.AI_PROVIDER ?? "placeholder";
  return (AI_PROVIDERS as readonly string[]).includes(value) ? (value as AiProviderName) : "placeholder";
}

/** The AI provider for this deployment. Add real providers here once one is chosen. */
export function getAiProvider(): AiProvider {
  const name = providerName();
  switch (name) {
    case "placeholder":
      return placeholderProvider;
    default: {
      const unreachable: never = name;
      return unreachable;
    }
  }
}

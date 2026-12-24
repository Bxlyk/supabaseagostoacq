import "server-only";
import { placeholderJobsProvider } from "@/lib/jobs/placeholder";
import type { JobsProvider } from "@/lib/jobs/types";

export type { JobsProvider, OutsideJob, OutsideJobQuery } from "@/lib/jobs/types";

const JOBS_PROVIDERS = ["placeholder"] as const;
type JobsProviderName = (typeof JOBS_PROVIDERS)[number];

function providerName(): JobsProviderName {
  const value = process.env.JOBS_PROVIDER ?? "placeholder";
  return (JOBS_PROVIDERS as readonly string[]).includes(value) ? (value as JobsProviderName) : "placeholder";
}

/** The outside-listings provider for this deployment. Add real providers here once one is chosen. */
export function getJobsProvider(): JobsProvider {
  const name = providerName();
  switch (name) {
    case "placeholder":
      return placeholderJobsProvider;
    default: {
      const unreachable: never = name;
      return unreachable;
    }
  }
}

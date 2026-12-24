import "server-only";
import type { JobsProvider } from "@/lib/jobs/types";

/** No outside listings until a jobs API is chosen; pasted links are kept as typed. */
export const placeholderJobsProvider: JobsProvider = {
  name: "placeholder",
  async search() {
    return [];
  },
  async fromUrl() {
    return null;
  },
};

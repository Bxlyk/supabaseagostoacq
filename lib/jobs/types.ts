/**
 * The one server-side interface for outside job listings. The listings API is still an
 * open decision, so the only implementation today is the placeholder in `placeholder.ts`.
 */

export type OutsideJob = {
  /** Stable id from the provider; stored as `job_matches.external_id`. */
  externalId: string;
  title: string;
  company: string;
  location: string | null;
  jobType: string | null;
  url: string | null;
  description: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  postedDate: string | null;
};

export type OutsideJobQuery = {
  title: string;
  location: string | null;
  remoteOnly: boolean;
  limit: number;
};

export type JobsProvider = {
  readonly name: string;
  search(query: OutsideJobQuery): Promise<OutsideJob[]>;
  /** Reads a single posting from a link the seeker pasted, if the provider can. */
  fromUrl(url: string): Promise<OutsideJob | null>;
};

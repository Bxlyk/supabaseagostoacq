"use server";

import { searchSeekers } from "@/lib/data/backoffice";

/** Staff: find seekers from a client-side picker. */
export async function findSeekers(query: string) {
  return searchSeekers(query);
}

/** What every backend server action returns: data on success, a readable message on failure. */
export type ActionResult<T = undefined> = T extends undefined
  ? { ok: true } | { ok: false; error: string }
  : { ok: true; data: T } | { ok: false; error: string };

export function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

export const UNAVAILABLE = "This feature is not available yet. Try again after the latest update.";

/** True when a table, column or function from a migration that is not applied yet is missing. */
export function isMissingSchema(error: { message?: string; code?: string } | null | undefined): boolean {
  if (!error) return false;
  return ["PGRST202", "PGRST204", "PGRST205", "42703", "42883", "42P01"].includes(error.code ?? "") || (error.message ?? "").includes("schema cache");
}

/** Turns a Postgres / PostgREST error into a message a user can act on. */
export function dbError(error: { message: string; code?: string } | null | undefined, fallback = "Something went wrong. Try again."): { ok: false; error: string } {
  if (!error) return fail(fallback);
  const message = error.message ?? "";
  switch (error.code) {
    case "42501":
      if (message.startsWith("permission denied") || message.includes("row-level security")) return fail("You don't have access to do that.");
      return fail(message || fallback);
    case "23505":
      return fail("That already exists.");
    case "23503":
      return fail("Something this depends on no longer exists.");
    case "23514":
      if (!message || message.includes("violates check constraint")) return fail("Some values are out of range. Check the form and try again.");
      return fail(message);
    case "22023":
    case "23P01":
    case "54000":
    case "P0001":
    case "P0002":
      return fail(message || fallback);
    case "22P02":
    case "22007":
    case "22008":
    case "22003":
    case "22001":
    case "23502":
      return fail("Some values are not valid. Check the form and try again.");
    case "PGRST116":
      return fail("That record was not found.");
    case "PGRST202":
    case "PGRST205":
      return fail(UNAVAILABLE);
    default:
      if (message.includes("schema cache")) return fail(UNAVAILABLE);
      console.error("Database error", error.code ?? "unknown", message);
      return fail(fallback);
  }
}

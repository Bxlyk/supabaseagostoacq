/** What every backend server action returns: data on success, a readable message on failure. */
export type ActionResult<T = undefined> = T extends undefined
  ? { ok: true } | { ok: false; error: string }
  : { ok: true; data: T } | { ok: false; error: string };

export function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

/** Turns a Postgres / PostgREST error into a message a user can act on. */
export function dbError(error: { message: string; code?: string } | null | undefined, fallback = "Something went wrong. Try again."): { ok: false; error: string } {
  if (!error) return fail(fallback);
  switch (error.code) {
    case "42501":
      return fail(error.message.startsWith("permission denied") ? "You don't have access to do that." : error.message);
    case "23505":
      return fail("That already exists.");
    case "23503":
      return fail("Something this depends on no longer exists.");
    case "23514":
      return fail("Some values are out of range. Check the form and try again.");
    case "PGRST202":
    case "PGRST205":
      return fail("This feature is not available yet. Try again after the latest update.");
    default:
      if (error.message.includes("schema cache")) {
        return fail("This feature is not available yet. Try again after the latest update.");
      }
      return fail(error.message || fallback);
  }
}

import "server-only";
import { actor } from "@/lib/actions/actor";
import { dbError, fail } from "@/lib/actions/result";
import type { AppRole } from "@/lib/auth/roles";
import type { CurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type LoadResult<T> = { ok: true; data: T } | { ok: false; error: string };

export type Db = Awaited<ReturnType<typeof createClient>>;
type DbError = { message: string; code?: string };

export const STAFF: readonly AppRole[] = ["staff", "admin"];
export const PAGE_LIMIT = 500;

class LoadFailure extends Error {}

/** Stops a loader with a readable message. */
export function stop(message: string): never {
  throw new LoadFailure(message);
}

/** Unwraps a query result or stops the loader. */
type Result = { data: unknown; error: DbError | null };
type Data<R extends Result> = R extends { error: null; data: infer D } ? D : never;

export function rows<R extends Result>(result: R): Data<R> {
  if (result.error) throw result.error;
  return result.data as Data<R>;
}

/** Unwraps a single-row result, stopping with `missing` when there is none. */
export function one<R extends Result>(result: R, missing: string): NonNullable<Data<R>> {
  if (result.error) throw result.error;
  if (!result.data) stop(missing);
  return result.data as NonNullable<Data<R>>;
}

/** Runs a loader for the given roles and turns failures into an `ActionResult`. */
export async function loader<T>(roles: readonly AppRole[], fallback: string, run: (db: Db, user: CurrentUser) => Promise<T>): Promise<LoadResult<T>> {
  const who = await actor(roles);
  if ("error" in who) return fail(who.error);
  try {
    const db = await createClient();
    const data = await run(db, who.user);
    return { ok: true, data };
  } catch (e) {
    if (e instanceof LoadFailure) return fail(e.message);
    if (e && typeof e === "object" && "message" in e && "code" in e) return dbError(e as DbError, fallback);
    console.error(fallback, e instanceof Error ? e.message : e);
    return fail(fallback);
  }
}

export function unique(values: Array<string | null | undefined>): string[] {
  return [...new Set(values.filter((v): v is string => Boolean(v)))];
}

export type Person = { id: string; name: string; email: string; role: string; candidateCode: string | null; company: string | null };

/** Staff-only lookup of names, candidate codes and companies for a set of user ids. */
export async function people(db: Db, userIds: Array<string | null | undefined>): Promise<Map<string, Person>> {
  const ids = unique(userIds);
  const out = new Map<string, Person>();
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const [profiles, seekers, clients] = await Promise.all([
      db.from("profiles").select("id, full_name, email, role").in("id", chunk),
      db.from("seeker_profiles").select("id, candidate_code").in("id", chunk),
      db.from("client_profiles").select("id, company_name").in("id", chunk),
    ]);
    const codes = new Map(rows(seekers).map((s) => [s.id, s.candidate_code]));
    const companies = new Map(rows(clients).map((c) => [c.id, c.company_name]));
    for (const p of rows(profiles)) {
      out.set(p.id, {
        id: p.id,
        name: p.full_name?.trim() || p.email,
        email: p.email,
        role: p.role,
        candidateCode: p.role === "seeker" ? (codes.get(p.id) ?? null) : null,
        company: p.role === "client" ? (companies.get(p.id) ?? null) : null,
      });
    }
  }
  return out;
}

export function person(map: Map<string, Person>, id: string | null | undefined): Person | null {
  return id ? (map.get(id) ?? null) : null;
}

/** Reads every row of a query in pages, past PostgREST's 1,000-row cap. */
export async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: DbError | null }>, max = 20_000): Promise<T[]> {
  const out: T[] = [];
  const size = 1000;
  while (out.length < max) {
    const result = await page(out.length, out.length + size - 1);
    if (result.error) throw result.error;
    const batch = result.data ?? [];
    out.push(...batch);
    if (batch.length < size) break;
  }
  return out.slice(0, max);
}

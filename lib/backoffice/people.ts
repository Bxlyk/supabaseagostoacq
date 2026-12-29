import "server-only";
import { loadStaffOptions } from "@/lib/data/backoffice";
import { people as lookup, type Person as BackendPerson } from "@/lib/data/shared";
import { createClient } from "@/lib/supabase/server";

export type Person = { id: string; name: string; email: string; role: string; code: string | null; company: string | null };

/** Staff-only lookup of names, candidate codes and company names. */
export async function loadPeople(ids: (string | null | undefined)[]) {
  const map = new Map<string, Person>();
  if (!ids.some(Boolean)) return { people: map, error: null };
  try {
    const found = await lookup(await createClient(), ids);
    for (const p of found.values()) map.set(p.id, { id: p.id, name: p.name, email: p.email, role: p.role, code: p.candidateCode, company: p.company });
    return { people: map, error: null };
  } catch (e) {
    return { people: map, error: e as { message: string; code?: string } };
  }
}

export function personName(people: Map<string, Person>, id: string | null | undefined, fallback = "Unknown") {
  return (id && people.get(id)?.name) || fallback;
}

export function companyName(people: Map<string, Person>, id: string | null | undefined) {
  const p = id ? people.get(id) : undefined;
  return p?.company || p?.name || "Unknown client";
}

export function nameOf(p: BackendPerson | null | undefined, fallback = "Unknown") {
  return p?.name || fallback;
}

export function companyOf(p: BackendPerson | null | undefined) {
  return p?.company || p?.name || "Unknown client";
}

export function candidateLabel(p: BackendPerson | null | undefined) {
  return p?.candidateCode ? `${p.name} · ${p.candidateCode}` : nameOf(p);
}

export async function loadStaff() {
  const result = await loadStaffOptions();
  return result.ok ? { staff: result.data, error: null } : { staff: [], error: { message: result.error } };
}

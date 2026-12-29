import "server-only";
import { createClient } from "@/lib/supabase/server";

export type Person = { id: string; name: string; email: string; role: string; code: string | null; company: string | null };

/** Staff-only lookup of names, candidate codes and company names. */
export async function loadPeople(ids: (string | null | undefined)[]) {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  const map = new Map<string, Person>();
  if (unique.length === 0) return { people: map, error: null };
  const supabase = await createClient();
  const [profiles, seekers, clients] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, role").in("id", unique),
    supabase.from("seeker_profiles").select("id, candidate_code").in("id", unique),
    supabase.from("client_profiles").select("id, company_name").in("id", unique),
  ]);
  const codes = new Map((seekers.data ?? []).map((s) => [s.id, s.candidate_code]));
  const companies = new Map((clients.data ?? []).map((c) => [c.id, c.company_name]));
  for (const p of profiles.data ?? []) {
    map.set(p.id, { id: p.id, name: p.full_name || p.email, email: p.email, role: p.role, code: codes.get(p.id) ?? null, company: companies.get(p.id) ?? null });
  }
  return { people: map, error: profiles.error ?? seekers.error ?? clients.error };
}

export function personName(people: Map<string, Person>, id: string | null | undefined, fallback = "Unknown") {
  return (id && people.get(id)?.name) || fallback;
}

export function companyName(people: Map<string, Person>, id: string | null | undefined) {
  const p = id ? people.get(id) : undefined;
  return p?.company || p?.name || "Unknown client";
}

export async function loadStaff() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("id, full_name, email, role").in("role", ["staff", "admin"]).order("full_name");
  return { staff: (data ?? []).map((p) => ({ id: p.id, name: p.full_name || p.email, email: p.email, role: p.role })), error };
}

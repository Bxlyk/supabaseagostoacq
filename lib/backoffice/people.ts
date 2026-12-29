import "server-only";
import { loadStaffOptions } from "@/lib/data/backoffice";
import type { Person } from "@/lib/data/shared";

export function nameOf(p: Person | null | undefined, fallback = "Unknown") {
  return p?.name || fallback;
}

export function companyOf(p: Person | null | undefined) {
  return p?.company || p?.name || "Unknown client";
}

export function candidateLabel(p: Person | null | undefined) {
  return p?.candidateCode ? `${p.name} · ${p.candidateCode}` : nameOf(p);
}

export async function loadStaff() {
  const result = await loadStaffOptions();
  return result.ok ? { staff: result.data, error: null } : { staff: [], error: { message: result.error } };
}

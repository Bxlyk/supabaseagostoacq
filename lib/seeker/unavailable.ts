import { dbError } from "@/lib/actions/result";

/** Readable load error, including the friendly message when pending tables are missing. */
export function loadError(error: { message: string; code?: string } | null | undefined, fallback: string): string | null {
  if (!error) return null;
  return dbError(error, fallback).error;
}

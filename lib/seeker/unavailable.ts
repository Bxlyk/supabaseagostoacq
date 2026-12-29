import { dbError } from "@/lib/actions/result";

/** Readable message for a failed page load. */
export function loadError(error: { message: string; code?: string } | null | undefined, fallback: string): string | null {
  if (!error) return null;
  return dbError(error, fallback).error;
}

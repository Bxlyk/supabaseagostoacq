import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Sends due follow-up reminders and next-day interview reminders. Called by the scheduler with CRON_SECRET. */
export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data, error } = await createAdminClient().schema("api").rpc("cron_send_reminders", {});
  if (error) return NextResponse.json({ error: "Reminder run failed" }, { status: 500 });
  const [counts] = data ?? [];
  return NextResponse.json({ followUps: counts?.follow_ups ?? 0, interviews: counts?.interviews ?? 0 });
}

import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function hasPremium(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("subscriptions").select("plan, status").eq("seeker_id", userId).maybeSingle();
  return Boolean(data && ["premium", "coaching"].includes(data.plan) && ["active", "trialing"].includes(data.status));
}

import "server-only";
import { createClient } from "@/lib/supabase/server";

export const JOB_ORDER_COLUMNS =
  "id, title, job_type, openings, openings_filled, pay_min, pay_max, pay_period, start_date, location, requirements, description, required_skills, urgency, status, status_changed_at, created_at, cancelled_reason";

export async function loadEmployerJobOrder(id: string, clientId: string) {
  const supabase = await createClient();
  return supabase.from("job_orders").select(JOB_ORDER_COLUMNS).eq("id", id).eq("client_id", clientId).maybeSingle();
}

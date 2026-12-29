import "server-only";
import { dbError, fail, type ActionResult } from "@/lib/actions/result";
import { createAdminClient } from "@/lib/supabase/admin";

export const AI_TOOLS = ["resume_score", "job_match", "rewrite", "cover_letter", "outreach", "mock_interview"] as const;
export type AiTool = (typeof AI_TOOLS)[number];

const LIMIT_MESSAGE = "You've reached this month's limit on the free plan.";

/**
 * Counts one AI use for the seeker. Call this before the model runs.
 * Rewrites are counted inside api.server_create_rewrite instead, because a
 * rewrite past the free allowance is stored locked rather than refused.
 */
export async function consumeAiUsage(seekerId: string, tool: AiTool): Promise<ActionResult> {
  const { error } = await createAdminClient().schema("api").rpc("server_consume_ai_usage", {
    p_seeker_id: seekerId,
    p_tool: tool,
  });
  if (!error) return { ok: true };
  if (error.message.includes("Monthly limit reached")) return fail(LIMIT_MESSAGE);
  return dbError(error, "Could not check your plan.");
}

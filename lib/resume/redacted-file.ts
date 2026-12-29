import "server-only";
import { dbError, fail, type ActionResult } from "@/lib/actions/result";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type FileBytes = { fileName: string; mimeType: string; base64: string };

/**
 * The redacted resume file for one of the signed-in employer's reviews. The bytes are
 * returned directly because the storage path contains the seeker's account id.
 */
export async function readRedactedResumeFile(reviewId: string): Promise<ActionResult<FileBytes>> {
  const supabase = await createClient();
  const { data: path, error } = await supabase.schema("api").rpc("employer_redacted_resume_path", { p_review_id: reviewId });
  if (error) return dbError(error);
  if (!path) return fail("No redacted resume file for this candidate yet.");
  const { data, error: downloadError } = await createAdminClient().storage.from("resumes-redacted").download(path);
  if (downloadError || !data) return fail("Could not open the file.");
  const pdf = path.toLowerCase().endsWith(".pdf");
  return {
    ok: true,
    data: {
      fileName: `candidate-resume.${pdf ? "pdf" : "txt"}`,
      mimeType: pdf ? "application/pdf" : "text/plain",
      base64: Buffer.from(await data.arrayBuffer()).toString("base64"),
    },
  };
}

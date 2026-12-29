"use server";

import { revalidatePath } from "next/cache";
import { actor } from "@/lib/actions/actor";
import { dbError, fail, type ActionResult } from "@/lib/actions/result";
import { isEmail, isId, isObject, text, webUrl } from "@/lib/actions/validate";
import { loadNextCandidate } from "@/lib/data/employer";
import { readRedactedResumeFile, type FileBytes } from "@/lib/resume/redacted-file";
import { createClient } from "@/lib/supabase/server";

export type CompanyProfileInput = {
  companyName: string;
  industry?: string | null;
  companySize?: string | null;
  website?: string | null;
  billingEmail?: string | null;
};

/** Employer saves their company profile. */
export async function saveCompanyProfile(input: CompanyProfileInput): Promise<ActionResult> {
  const who = await actor(["client"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input)) return fail("Fill in your company profile.");
  const companyName = text(input.companyName, 200);
  if (!companyName) return fail("Add your company name.");
  const website = webUrl(input.website, 500);
  if (website === "invalid") return fail("Enter a website that starts with https://.");
  const billingEmail = text(input.billingEmail, 320);
  if (billingEmail && !isEmail(billingEmail)) return fail("Enter a valid billing email.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("client_profiles")
    .update({
      company_name: companyName,
      industry: text(input.industry, 120),
      company_size: text(input.companySize, 40),
      website,
      billing_email: billingEmail,
      onboarding_complete: true,
    })
    .eq("id", who.user.id)
    .select("id");
  if (error) return dbError(error, "Could not save your company profile.");
  if (!data?.length) return fail("Company profile not found.");
  revalidatePath("/employer", "layout");
  return { ok: true };
}

/** Employer: the redacted resume file for a candidate under review. */
export async function getRedactedResumeFile(reviewId: string): Promise<ActionResult<FileBytes>> {
  const who = await actor(["client"]);
  if ("error" in who) return fail(who.error);
  if (!isId(reviewId)) return fail("Candidate not found.");
  return readRedactedResumeFile(reviewId);
}

/** Employer: fetch the next candidate from a client component after a decision. */
export async function getNextCandidate(jobOrderId?: string | null) {
  return loadNextCandidate(jobOrderId);
}

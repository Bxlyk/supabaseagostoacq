/**
 * First-pass redaction draft for staff. Staff review it before saving through
 * `api.staff_set_redacted_resume`, which re-checks name, email, phone and LinkedIn.
 */
export function redactResumeDraft(
  text: string,
  identity: { fullName: string | null; email: string | null; phone: string | null; linkedinUrl: string | null },
): string {
  let out = text;
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const names = (identity.fullName ?? "").split(/\s+/).filter((n) => n.length >= 2);
  if (identity.fullName?.trim()) out = out.replace(new RegExp(escape(identity.fullName.trim()), "gi"), "[Candidate]");
  for (const n of names) out = out.replace(new RegExp(`\\b${escape(n)}\\b`, "gi"), "[Candidate]");

  out = out.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email removed]");
  out = out.replace(/(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g, "[phone removed]");
  out = out.replace(/(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/[^\s)]+/gi, "[LinkedIn removed]");
  out = out.replace(/(?:https?:\/\/)?(?:www\.)?(?:github\.com|twitter\.com|x\.com)\/[^\s)]+/gi, "[link removed]");
  out = out.replace(/\b\d{1,5}\s+[A-Za-z0-9.\s]{2,30}\s(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct)\b\.?/gi, "[address removed]");
  if (identity.linkedinUrl) out = out.replace(new RegExp(escape(identity.linkedinUrl), "gi"), "[LinkedIn removed]");

  return out.replace(/(\[Candidate\]\s*){2,}/g, "[Candidate] ");
}

/** True when text still carries the candidate's full name, email, phone or LinkedIn. */
export function containsIdentity(
  text: string,
  identity: { fullName: string | null; email: string | null; phone: string | null; linkedinUrl: string | null },
): boolean {
  const hay = text.toLowerCase().replace(/\s+/g, " ");
  const name = (identity.fullName ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  const email = (identity.email ?? "").trim().toLowerCase();
  const phone = (identity.phone ?? "").replace(/\D/g, "");
  const linkedin = (identity.linkedinUrl ?? "").trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, "");
  return (
    (name.length >= 3 && hay.includes(name)) ||
    (email.length >= 5 && hay.includes(email)) ||
    (phone.length >= 7 && hay.replace(/\D/g, "").includes(phone)) ||
    (linkedin.length >= 12 && hay.includes(linkedin))
  );
}

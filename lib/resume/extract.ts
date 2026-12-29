import "server-only";
import mammoth from "mammoth";
import { extractFormFields, extractLinks, extractText, getDocumentProxy, getMeta } from "unpdf";

export const RESUME_MIME_TYPES = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/msword": "doc",
  "text/plain": "txt",
} as const;

export type ResumeMime = keyof typeof RESUME_MIME_TYPES;
export const RESUME_MAX_BYTES = 10 * 1024 * 1024;

export function isResumeMime(value: string): value is ResumeMime {
  return Object.hasOwn(RESUME_MIME_TYPES, value);
}

export class ExtractionError extends Error {}

function tidy(text: string) {
  return text.replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Server-side text extraction for an uploaded resume. */
export async function extractResumeText(bytes: Uint8Array, mime: ResumeMime): Promise<string> {
  const kind = RESUME_MIME_TYPES[mime];
  let text: string;
  switch (kind) {
    case "txt":
      text = new TextDecoder().decode(bytes);
      break;
    case "pdf":
      text = (await extractText(bytes, { mergePages: true })).text;
      break;
    case "docx":
      text = (await mammoth.extractRawText({ buffer: Buffer.from(bytes) })).value;
      break;
    case "doc":
      throw new ExtractionError("Older .doc files can't be read. Save it as .docx or PDF and upload again.");
    default: {
      const unreachable: never = kind;
      throw new ExtractionError(`Unsupported file type ${unreachable}`);
    }
  }
  const result = tidy(text);
  if (result.length < 40) {
    throw new ExtractionError("We couldn't read text from this file. If it's a scanned image, upload a text PDF or .docx.");
  }
  return result.slice(0, 60_000);
}

/** Everything readable in a redacted file, including PDF properties, links and form fields. */
export async function extractFileForReview(bytes: Uint8Array, mime: "application/pdf" | "text/plain"): Promise<string> {
  const body = await extractResumeText(bytes.slice(), mime);
  if (mime === "text/plain") return new TextDecoder().decode(bytes);
  const doc = await getDocumentProxy(bytes.slice());
  try {
    const [{ text }, { info, metadata }, { links }, fields] = await Promise.all([
      extractText(doc, { mergePages: true }),
      getMeta(doc),
      extractLinks(doc),
      extractFormFields(doc),
    ]);
    const meta = metadata ? JSON.stringify([...metadata]) : "";
    return [body, text, info.Title, info.Author, info.Subject, info.Keywords, meta, ...links.flat(), ...fields.map((f) => f.value)]
      .filter(Boolean)
      .join("\n");
  } finally {
    await doc.loadingTask.destroy();
  }
}

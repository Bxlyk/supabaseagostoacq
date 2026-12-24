import "server-only";
import mammoth from "mammoth";
import { extractText } from "unpdf";

export const RESUME_MIME_TYPES = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/msword": "doc",
  "text/plain": "txt",
} as const;

export type ResumeMime = keyof typeof RESUME_MIME_TYPES;
export const RESUME_MAX_BYTES = 10 * 1024 * 1024;

export function isResumeMime(value: string): value is ResumeMime {
  return value in RESUME_MIME_TYPES;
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

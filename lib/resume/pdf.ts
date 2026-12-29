import type { ResumeContent } from "@/lib/resume/content";

/**
 * A small text-only PDF writer for resumes. It uses the standard Helvetica fonts, so it
 * needs no font files and covers Western European characters.
 */

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 54;
const WIDTH = PAGE_W - MARGIN * 2;

// Helvetica advance widths (per 1000 em) for ASCII 32..126.
const REGULAR = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];

const WIN_ANSI: Record<string, number> = {
  "€": 128, "‚": 130, "„": 132, "…": 133, "‘": 145, "’": 146, "“": 147, "”": 148, "•": 149, "–": 150, "—": 151, "™": 153,
};

function encodeChar(ch: string): number {
  const code = ch.codePointAt(0) ?? 63;
  if (code >= 32 && code <= 126) return code;
  if (code >= 160 && code <= 255) return code;
  if (WIN_ANSI[ch]) return WIN_ANSI[ch];
  const base = ch.normalize("NFD").charCodeAt(0);
  return base >= 32 && base <= 126 ? base : 63;
}

function measure(s: string, size: number, bold: boolean): number {
  const table = bold ? BOLD : REGULAR;
  let total = 0;
  for (const ch of s) {
    const c = encodeChar(ch);
    total += c >= 32 && c <= 126 ? table[c - 32] : 556;
  }
  return (total * size) / 1000;
}

function pdfString(s: string): string {
  let out = "";
  for (const ch of s) {
    const c = encodeChar(ch);
    if (c === 40 || c === 41 || c === 92) out += `\\${String.fromCharCode(c)}`;
    else if (c > 126) out += `\\${c.toString(8)}`;
    else out += String.fromCharCode(c);
  }
  return `(${out})`;
}

function wrap(s: string, size: number, bold: boolean, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of s.replace(/\r/g, "").split("\n")) {
    let line = "";
    for (let word of paragraph.split(/\s+/).filter(Boolean)) {
      while (measure(word, size, bold) > width) {
        let cut = word.length - 1;
        while (cut > 1 && measure(word.slice(0, cut), size, bold) > width) cut -= 1;
        if (line) lines.push(line);
        lines.push(word.slice(0, cut));
        line = "";
        word = word.slice(cut);
      }
      const next = line ? `${line} ${word}` : word;
      if (measure(next, size, bold) <= width) line = next;
      else {
        lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

class Layout {
  pages: string[][] = [[]];
  y = PAGE_H - MARGIN;

  private ensure(height: number) {
    if (this.y - height < MARGIN) {
      this.pages.push([]);
      this.y = PAGE_H - MARGIN;
    }
  }

  gap(n: number) {
    this.y -= n;
  }

  line(s: string, size: number, bold = false, x = MARGIN, keep = 0) {
    const height = size * 1.35;
    this.ensure(height + keep);
    this.y -= height;
    this.pages[this.pages.length - 1].push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${x} ${this.y.toFixed(2)} Td ${pdfString(s)} Tj ET`);
  }

  text(s: string, size = 10.5, bold = false, indent = 0) {
    for (const l of wrap(s, size, bold, WIDTH - indent)) this.line(l, size, bold, MARGIN + indent);
  }

  bullet(s: string) {
    const lines = wrap(s, 10.5, false, WIDTH - 14);
    lines.forEach((l, i) => {
      this.line(l, 10.5, false, MARGIN + 14);
      if (i === 0) this.pages[this.pages.length - 1].push(`BT /F1 10.5 Tf ${MARGIN + 3} ${this.y.toFixed(2)} Td ${pdfString("•")} Tj ET`);
    });
  }

  heading(s: string) {
    this.gap(10);
    this.line(s.toUpperCase(), 11, true, MARGIN, 30);
    this.y -= 4;
    this.pages[this.pages.length - 1].push(`0.5 w ${MARGIN} ${this.y.toFixed(2)} m ${PAGE_W - MARGIN} ${this.y.toFixed(2)} l S`);
    this.gap(2);
  }
}

function assemble(pages: string[][], title: string): Buffer {
  const objects: string[] = [];
  const add = (body: string) => objects.push(body);
  add("<< /Type /Catalog /Pages 2 0 R >>");
  add("");
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const info = add(`<< /Title ${pdfString(title)} /Producer (Agosto ACQ) >>`);
  const kids: number[] = [];
  for (const page of pages) {
    const stream = page.join("\n");
    const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${content} 0 R >>`));
  }
  objects[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;

  let out = "%PDF-1.4\n";
  const offsets = objects.map((body, i) => {
    const at = out.length;
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) out += `${String(o).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

export function hasResumeContent(content: ResumeContent | null | undefined): content is ResumeContent {
  return Boolean(content && (content.summary || content.experience?.length || content.education?.length || content.skills?.length || content.certifications?.length));
}

export type ResumePdfInput = {
  name: string;
  headline?: string | null;
  contact: Array<string | null | undefined>;
  title: string;
  content: ResumeContent | null;
  fallbackText?: string | null;
};

/** Renders builder content, or plain resume text when there is no builder content. */
export function renderResumePdf(input: ResumePdfInput): Buffer {
  const doc = new Layout();
  const content = input.content;
  if (hasResumeContent(content)) {
    doc.text(input.name, 20, true);
    if (input.headline?.trim()) doc.text(input.headline, 12);
    const contact = input.contact.filter((c): c is string => Boolean(c?.trim()));
    if (contact.length) doc.text(contact.join("  |  "), 9.5);
    if (content.summary) {
      doc.heading("Summary");
      doc.text(content.summary);
    }
    if (content.experience?.length) {
      doc.heading("Experience");
      content.experience.forEach((job, i) => {
        if (i > 0) doc.gap(6);
        doc.text([job.title, job.company].filter(Boolean).join(", "), 11, true);
        const dates = [job.start, job.end ?? (job.start ? "Present" : undefined)].filter(Boolean).join(" – ");
        const meta = [job.location, dates].filter(Boolean).join("  |  ");
        if (meta) doc.text(meta, 9.5);
        for (const b of job.bullets) doc.bullet(b);
      });
    }
    if (content.education?.length) {
      doc.heading("Education");
      for (const e of content.education) doc.text([e.degree, e.school, e.year].filter(Boolean).join(", "));
    }
    if (content.skills?.length) {
      doc.heading("Skills");
      doc.text(content.skills.join(", "));
    }
    if (content.certifications?.length) {
      doc.heading("Certifications");
      for (const c of content.certifications) doc.bullet(c);
    }
  } else {
    for (const paragraph of (input.fallbackText ?? "").split(/\n\s*\n/)) {
      doc.text(paragraph);
      doc.gap(6);
    }
  }
  return assemble(doc.pages, input.title);
}

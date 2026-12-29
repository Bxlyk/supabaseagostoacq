import type { ResumeContent } from "@/lib/resume/content";

export type ResumePdfInput = {
  name: string;
  headline: string | null;
  contact: string[];
  content: ResumeContent;
  resumeText: string | null;
};

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 54;
const WIDTH = PAGE_W - MARGIN * 2;

// Helvetica advance widths (per 1000 em) for ASCII 32–126.
const REGULAR = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278,
  584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944,
  667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500,
  278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

const WIN_ANSI: Record<string, number> = {
  "€": 0x80, "‚": 0x82, "„": 0x84, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "™": 0x99,
};

/** Maps text onto WinAnsi bytes, stored one char per byte. */
function encode(text: string): string {
  let out = "";
  for (const ch of text.replace(/\t/g, " ")) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 32 && code <= 126) out += ch;
    else if (code >= 0xa0 && code <= 0xff) out += ch;
    else if (WIN_ANSI[ch]) out += String.fromCharCode(WIN_ANSI[ch]);
    else if (code === 0x2011 || code === 0x2010) out += "-";
    else if (code === 0x25aa || code === 0x25cf || code === 0xf0b7) out += String.fromCharCode(0x95);
    else if (code > 126) {
      const base = ch.normalize("NFKD").replace(/[^\x20-\x7e]/g, "");
      out += base || "?";
    }
  }
  return out;
}

function widthOf(text: string, size: number, bold: boolean): number {
  let units = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    units += code >= 32 && code <= 126 ? REGULAR[code - 32] : 556;
  }
  return ((units * size) / 1000) * (bold ? 1.07 : 1);
}

function wrap(text: string, size: number, bold: boolean, max: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    const words = encode(paragraph).split(/ +/).filter(Boolean);
    let line = "";
    for (let word of words) {
      while (widthOf(word, size, bold) > max) {
        let cut = word.length - 1;
        while (cut > 1 && widthOf(word.slice(0, cut), size, bold) > max) cut--;
        if (line) lines.push(line);
        lines.push(word.slice(0, cut));
        line = "";
        word = word.slice(cut);
      }
      const next = line ? `${line} ${word}` : word;
      if (widthOf(next, size, bold) > max) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
  }
  return lines;
}

function escapePdf(text: string): string {
  return text.replace(/[\\()]/g, (c) => `\\${c}`);
}

type Style = { size?: number; bold?: boolean; gray?: number; indent?: number; after?: number };

class Layout {
  pages: string[][] = [[]];
  y = PAGE_H - MARGIN;

  private get ops() {
    return this.pages[this.pages.length - 1];
  }

  ensure(height: number) {
    if (this.y - height < MARGIN) {
      this.pages.push([]);
      this.y = PAGE_H - MARGIN;
    }
  }

  gap(height: number) {
    this.y -= height;
  }

  text(value: string, { size = 10.5, bold = false, gray = 0.12, indent = 0, after = 0 }: Style = {}) {
    const leading = size * 1.38;
    for (const line of wrap(value, size, bold, WIDTH - indent)) {
      this.ensure(leading);
      this.y -= leading;
      this.ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${gray} g ${MARGIN + indent} ${this.y.toFixed(2)} Td (${escapePdf(line)}) Tj ET`);
    }
    this.y -= after;
  }

  bullet(value: string) {
    this.ensure(15);
    this.ops.push(`BT /F1 10.5 Tf 0.12 g ${MARGIN + 4} ${(this.y - 10.5 * 1.38).toFixed(2)} Td (${String.fromCharCode(0x95)}) Tj ET`);
    this.text(value, { indent: 16, after: 1.5 });
  }

  rule() {
    this.ops.push(`0.75 G 0.6 w ${MARGIN} ${this.y.toFixed(2)} m ${PAGE_W - MARGIN} ${this.y.toFixed(2)} l S`);
  }

  section(title: string) {
    this.ensure(60);
    this.gap(14);
    this.text(title.toUpperCase(), { size: 11, bold: true, gray: 0.09, after: 4 });
    this.rule();
    this.gap(4);
  }
}

export function hasResumeContent(content: ResumeContent | null | undefined): boolean {
  if (!content) return false;
  return Boolean(
    content.summary || content.experience?.length || content.education?.length || content.skills?.length || content.certifications?.length,
  );
}

/** Renders a resume as a simple multi-page PDF. */
export function renderResumePdf(input: ResumePdfInput): Uint8Array<ArrayBuffer> {
  const doc = new Layout();
  doc.text(input.name, { size: 22, bold: true, gray: 0.09, after: 2 });
  if (input.headline) doc.text(input.headline, { size: 12, gray: 0.3 });
  if (input.contact.length) doc.text(input.contact.join("  |  "), { size: 9.5, gray: 0.4 });
  doc.gap(8);
  doc.rule();

  const c = input.content;
  if (hasResumeContent(c)) {
    if (c.summary) {
      doc.section("Summary");
      doc.text(c.summary);
    }
    if (c.experience?.length) {
      doc.section("Experience");
      for (const job of c.experience) {
        doc.ensure(45);
        doc.gap(4);
        doc.text(job.title, { size: 11, bold: true });
        const dates = [job.start, job.end].filter(Boolean).join(" – ");
        const meta = [job.company, job.location, dates].filter(Boolean).join("  ·  ");
        if (meta) doc.text(meta, { size: 9.5, gray: 0.4, after: 2 });
        for (const bullet of job.bullets) doc.bullet(bullet);
      }
    }
    if (c.skills?.length) {
      doc.section("Skills");
      doc.text(c.skills.join(", "));
    }
    if (c.education?.length) {
      doc.section("Education");
      for (const school of c.education) {
        doc.text(school.school, { bold: true });
        const meta = [school.degree, school.year].filter(Boolean).join("  ·  ");
        if (meta) doc.text(meta, { gray: 0.35, after: 3 });
      }
    }
    if (c.certifications?.length) {
      doc.section("Certifications");
      for (const cert of c.certifications) doc.bullet(cert);
    }
  } else if (input.resumeText) {
    doc.gap(10);
    for (const paragraph of input.resumeText.split(/\n\s*\n/)) doc.text(paragraph, { after: 6 });
  }

  const objects: string[] = [];
  const add = (body: string) => objects.push(body);
  add("<< /Type /Catalog /Pages 2 0 R >>");
  add("");
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const kids: number[] = [];
  for (const ops of doc.pages) {
    const stream = ops.join("\n");
    const contentId = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    kids.push(
      add(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`,
      ),
    );
  }
  objects[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i);
  return bytes;
}

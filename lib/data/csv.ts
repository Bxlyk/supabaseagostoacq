/** CSV export for reports and tables. Cells that a spreadsheet would run as formulas are escaped. */

export type CsvFile = { fileName: string; mimeType: "text/csv"; content: string; rowCount: number };

function cell(value: unknown): string {
  if (value == null) return "";
  let s = typeof value === "object" ? JSON.stringify(value) : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(fileName: string, records: ReadonlyArray<Record<string, unknown>>, columns?: readonly string[]): CsvFile {
  const keys = columns ?? (records[0] ? Object.keys(records[0]) : []);
  const lines = [keys.map(cell).join(","), ...records.map((r) => keys.map((k) => cell(r[k])).join(","))];
  return { fileName, mimeType: "text/csv", content: lines.join("\r\n") + "\r\n", rowCount: records.length };
}

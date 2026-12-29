/** Browser helpers for files returned by server actions. */

export function fileBlob(file: { mimeType: string; base64: string }): Blob {
  const bytes = Uint8Array.from(atob(file.base64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: file.mimeType });
}

export function downloadBlob(fileName: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function downloadCsv(file: { fileName: string; mimeType: string; content: string }) {
  downloadBlob(file.fileName, new Blob([file.content], { type: file.mimeType }));
}

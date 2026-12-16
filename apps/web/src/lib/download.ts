/**
 * Saves text generated in the browser as a file. The byte order mark makes spreadsheets read
 * CSV as UTF-8 (accents in names).
 */
export function downloadText(text: string, filename: string, type: string): void {
  const prefix = type.startsWith("text/csv") ? "\uFEFF" : "";
  const url = URL.createObjectURL(new Blob([prefix, text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** YYYY-MM-DD of today in the visitor's clock, for file names. */
export function todayStamp(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

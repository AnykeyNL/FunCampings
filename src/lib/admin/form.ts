/** Small helpers for reading admin form posts. */
export const str = (fd: FormData, name: string) => String(fd.get(name) ?? "").trim();
export const opt = (fd: FormData, name: string) => str(fd, name) || null;

export function num(fd: FormData, name: string): number | null {
  const v = str(fd, name).replace(",", ".");
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** "12,50", "12.5", "gratis", "0" → cents; empty → null. */
export function priceToCents(value: string): number | null {
  const v = value.trim().toLowerCase().replace("€", "").trim();
  if (!v) return null;
  if (v === "gratis" || v === "free") return 0;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

export const centsToPrice = (c: number | null | undefined) =>
  c === null || c === undefined ? "" : c === 0 ? "0" : (c / 100).toFixed(2).replace(".", ",");

export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " en ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "item";
}

/** Accepts only http(s) URLs; anything else becomes null. */
export function safeUrl(value: string): string | null {
  if (!value) return null;
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export type FormState = { error?: string; ok?: string } | undefined;

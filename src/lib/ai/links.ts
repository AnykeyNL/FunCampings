/** Strips tracking parameters so the same link pasted twice is recognised. */
export function normaliseUrl(raw: string): string {
  try {
    const u = new URL(raw.trim());
    u.hash = "";
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid|igshid|mc_|ref$)/i.test(k)) u.searchParams.delete(k);
    return u.href;
  } catch {
    return raw.trim();
  }
}


/** "https://… | event | reden" lines → links. */
export function parseLinks(text: string): { url: string; kind: string; reason: string }[] {
  const out: { url: string; kind: string; reason: string }[] = [];
  for (const line of text.split("\n")) {
    const m = line.match(/(https?:\/\/[^\s|)>\]]+)\s*\|?\s*(event|place|news)?\s*\|?\s*(.*)/i);
    if (!m) continue;
    const url = normaliseUrl(m[1].replace(/[.,;]+$/, ""));
    if (!out.some((o) => o.url === url)) out.push({ url, kind: (m[2] ?? "").toLowerCase(), reason: m[3]?.trim() ?? "" });
  }
  return out;
}


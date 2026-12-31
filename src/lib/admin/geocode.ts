import "server-only";

/**
 * Looks up coordinates for a Dutch address with PDOK Locatieserver, the free
 * government address service (no key needed). Returns null when nothing is found.
 */
export async function geocode(query: string): Promise<{ lat: number; lng: number; label: string } | null> {
  if (!query.trim()) return null;
  const url = new URL("https://api.pdok.nl/bzk/locatieserver/search/v3_1/free");
  url.searchParams.set("q", query);
  url.searchParams.set("rows", "1");
  url.searchParams.set("fl", "weergavenaam,centroide_ll");
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000), cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { response?: { docs?: { weergavenaam: string; centroide_ll: string }[] } };
    const doc = data.response?.docs?.[0];
    const m = doc?.centroide_ll.match(/POINT\(([-\d.]+) ([-\d.]+)\)/);
    if (!doc || !m) return null;
    return { lng: Number(m[1]), lat: Number(m[2]), label: doc.weergavenaam };
  } catch {
    return null;
  }
}

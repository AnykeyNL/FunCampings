import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/** What the AI gets to read from a pasted link. */
export type PageContent = {
  url: string;
  title: string;
  meta: Record<string, string>;
  jsonLd: string[];
  /** Images on the page that could illustrate it: OpenGraph first, then JSON-LD, then large <img> tags. */
  images: { url: string; alt: string }[];
  /** Links on the page, most useful first (tickets, registration, location, prices), for following up on details. */
  links: { url: string; text: string }[];
  text: string;
  truncated: boolean;
};

const MAX_BYTES = 3 * 1024 * 1024;
export const MAX_TEXT = 60_000;

/** True for addresses on the public internet; false for loopback, private, link-local and similar ranges. */
export function isPublicIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
    if (a === 100 && b >= 64 && b <= 127) return false; // carrier-grade NAT
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 192 && b === 0) return false;
    if (a === 198 && (b === 18 || b === 19)) return false;
    return true;
  }
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v === "::" || v === "::1") return false;
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPublicIp(mapped[1]);
    if (/^(fc|fd|fe8|fe9|fea|feb|ff)/.test(v)) return false;
    return true;
  }
  return false;
}

export async function assertPublic(url: URL) {
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Alleen http- en https-links.");
  if (url.port && !["80", "443"].includes(url.port)) throw new Error("Deze poort wordt niet opgehaald.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => []);
  if (addrs.length === 0) throw new Error("Deze website bestaat niet (domein niet gevonden).");
  if (!addrs.every((a) => isPublicIp(a.address))) throw new Error("Deze link wijst naar een intern adres.");
}

/** Fetches a public web page (following up to 5 redirects) and turns it into readable text. */
export async function fetchPage(input: string): Promise<PageContent> {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new Error("Dit is geen geldige link.");
  }
  let res: Response | null = null;
  for (let hop = 0; hop < 6; hop++) {
    await assertPublic(url);
    res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; FunCampingsBot/1.0)",
        Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
        "Accept-Language": "nl,en;q=0.8",
      },
      cache: "no-store",
    }).catch((e: Error) => {
      throw new Error(networkError(e, "De website"));
    });
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      url = new URL(location, url);
      continue;
    }
    break;
  }
  if (!res || (res.status >= 300 && res.status < 400)) throw new Error("Te veel doorverwijzingen.");
  if (res.status === 401 || res.status === 403 || res.status === 429)
    throw new Error(`Deze website laat geen automatische bezoekers toe (fout ${res.status}); veel ticketsites zoals Hipsy doen dat.`);
  if (!res.ok) throw new Error(`De website gaf fout ${res.status}.`);
  const type = res.headers.get("content-type") ?? "";
  if (!/text\/html|xhtml|text\/plain/.test(type)) throw new Error("Deze link is geen webpagina (bijvoorbeeld een pdf of afbeelding).");

  const body = await readLimited(res);
  return /text\/plain/.test(type) ? fromPlain(url.href, body) : fromHtml(url.href, body);
}

async function readLimited(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      break;
    }
    chunks.push(value);
  }
  return new TextDecoder("utf-8").decode(Buffer.concat(chunks));
}

function fromPlain(url: string, body: string): PageContent {
  const text = body.replace(/\s+\n/g, "\n").trim();
  return { url, title: "", meta: {}, jsonLd: [], images: [], links: [], text: text.slice(0, MAX_TEXT), truncated: text.length > MAX_TEXT };
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", euro: "€", hellip: "…", ndash: "–", mdash: "—" };
export function decodeEntities(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Strips a page down to its visible text, plus title, meta tags and JSON-LD (which often holds event data). */
export function fromHtml(url: string, html: string): PageContent {
  const jsonLd = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
    .map((m) => m[1].trim())
    .filter(Boolean)
    .slice(0, 10);
  const meta: Record<string, string> = {};
  for (const m of html.matchAll(/<meta\s+[^>]*>/gi)) {
    const tag = m[0];
    const key = tag.match(/(?:property|name)=["']([^"']+)["']/i)?.[1]?.toLowerCase();
    const content = tag.match(/content=["']([^"']*)["']/i)?.[1];
    if (key && content && /^(description|og:|twitter:title|twitter:description|twitter:image|event:|article:published_time)/.test(key)) {
      meta[key] = decodeEntities(content).slice(0, 1000);
    }
  }
  const images = findImages(url, html, meta, jsonLd);
  const links = findLinks(url, html);
  const title = decodeEntities(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").replace(/\s+/g, " ").trim();
  const text = decodeEntities(
    html
      .replace(/<(script|style|noscript|svg|template|iframe)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article|\/header|\/footer)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t\f\r]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { url, title, meta, jsonLd, images, links, text: text.slice(0, MAX_TEXT), truncated: text.length > MAX_TEXT };
}

const USEFUL_LINK =
  /ticket|kaart|aanmeld|inschrijv|registr|reserv|boek|book|bestel|order|prijs|prijzen|tarie|price|pricing|entree|locatie|location|route|adres|address|contact|bereikbaar|maps\.|goo\.gl\/maps|eventbrite|eventix|weeztix|tickettailor|ticketmaster|yourticketprovider|ticketkantoor|paylogic|universe\.com|eventix|agenda|programma|event/i;
const SKIP_LINK = /facebook\.com|instagram\.com|twitter\.com|x\.com\/|tiktok\.com|youtube\.com|linkedin\.com|whatsapp|pinterest|\.(jpe?g|png|gif|webp|svg|pdf|zip)(\?|$)/i;

/** Links with their visible text, deduplicated; links that may hold tickets, prices or the address come first. */
export function findLinks(pageUrl: string, html: string, max = 60): { url: string; text: string }[] {
  const seen = new Set<string>([pageUrl.split("#")[0]]);
  const all: { url: string; text: string; useful: boolean }[] = [];
  for (const m of html.matchAll(/<a\s[^>]*href=["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let url: URL;
    try {
      url = new URL(decodeEntities(m[1]), pageUrl);
    } catch {
      continue;
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") continue;
    url.hash = "";
    const href = url.href;
    if (seen.has(href) || SKIP_LINK.test(href)) continue;
    seen.add(href);
    const text = decodeEntities(m[2].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 80);
    all.push({ url: href, text, useful: USEFUL_LINK.test(`${href} ${text}`) });
  }
  return [...all.filter((l) => l.useful), ...all.filter((l) => !l.useful)].slice(0, max).map(({ url, text }) => ({ url, text }));
}

/** Image CDNs that serve resized copies: ask for the original instead of a thumbnail. */
export function originalImage(url: string): string {
  // Wix: https://static.wixstatic.com/media/<id>~mv2.png/v1/fill/w_427,.../name.png
  const wix = url.match(/^(https:\/\/static\.wixstatic\.com\/media\/[^/]+\.(?:png|jpe?g|webp|gif))\/v1\//i);
  if (wix) return wix[1];
  return url;
}

const SKIP_IMAGE = /(logo|icon|favicon|sprite|avatar|pixel|tracking|spacer|badge|emoji|\.svg($|\?))/i;

/** Collects up to 12 likely content images, absolute and de-duplicated. */
export function findImages(pageUrl: string, html: string, meta: Record<string, string>, jsonLd: string[]) {
  const out: { url: string; alt: string }[] = [];
  const add = (src: string | undefined, alt = "") => {
    if (!src || src.startsWith("data:")) return;
    let abs: string;
    try {
      abs = new URL(decodeEntities(src.trim()), pageUrl).href;
    } catch {
      return;
    }
    abs = originalImage(abs);
    if (!/^https?:/.test(abs) || SKIP_IMAGE.test(abs) || out.some((i) => i.url === abs)) return;
    out.push({ url: abs, alt: alt.slice(0, 120) });
  };
  add(meta["og:image"] ?? meta["og:image:url"] ?? meta["og:image:secure_url"], "og:image");
  add(meta["twitter:image"], "twitter:image");
  for (const block of jsonLd) {
    for (const m of block.matchAll(/"image"\s*:\s*(?:\[\s*)?(?:\{[^}]*?"url"\s*:\s*)?"([^"]+)"/g)) add(m[1].replace(/\\\//g, "/"), "json-ld");
  }
  for (const m of html.matchAll(/<img\s[^>]*>/gi)) {
    const tag = m[0];
    const width = Number(tag.match(/\swidth=["']?(\d+)/i)?.[1] ?? 0);
    if (width && width < 200) continue;
    const srcset = tag.match(/\s(?:data-)?srcset=["']([^"']+)["']/i)?.[1];
    // Candidates are separated by a comma *followed by whitespace*: URLs themselves may
    // contain commas (Wix: /v1/fill/w_427,h_639,al_c/...).
    const largest = srcset
      ?.split(/,\s+/)
      .map((p) => p.trim().split(/\s+/))
      .sort((a, b) => parseInt(b[1] ?? "0") - parseInt(a[1] ?? "0"))[0]?.[0];
    const src = largest ?? tag.match(/\s(?:data-src|src)=["']([^"']+)["']/i)?.[1];
    add(src, decodeEntities(tag.match(/\salt=["']([^"']*)["']/i)?.[1] ?? ""));
    if (out.length >= 12) break;
  }
  return out.slice(0, 12);
}

/** Explains a failed fetch ("fetch failed" says nothing) from the underlying error code. */
export function networkError(e: Error, what: string, hint = ""): string {
  if (e.name === "TimeoutError") return `${what} reageerde niet op tijd.`;
  const code = String((e.cause as { code?: string } | undefined)?.code ?? "");
  if (/CERT|SELF_SIGNED|UNABLE_TO_(GET|VERIFY)|ERR_TLS/.test(code)) {
    return `${what} kon niet veilig worden opgehaald: de website heeft een onvolledig of ongeldig beveiligingscertificaat (${code}).${hint}`;
  }
  if (/ECONNRESET|UND_ERR_SOCKET|EPIPE/.test(code)) return `${what}: de website verbrak de verbinding (${code}); waarschijnlijk blokkeert hij servers.${hint}`;
  if (/ENOTFOUND|EAI_AGAIN/.test(code)) return `${what}: de website bestaat niet of is onbereikbaar (${code}).`;
  if (/ECONNREFUSED|EHOSTUNREACH|ENETUNREACH|ETIMEDOUT|UND_ERR_CONNECT_TIMEOUT/.test(code)) return `${what}: geen verbinding met de website (${code}).`;
  return `${what} kon niet worden opgehaald${code ? ` (${code})` : ""}.`;
}

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };

/** Downloads a public image (max 20 MB) and returns its bytes and file extension. */
export async function fetchImage(input: string): Promise<{ bytes: Buffer; ext: string }> {
  let url = new URL(input);
  let res: Response | null = null;
  for (let hop = 0; hop < 6; hop++) {
    await assertPublic(url);
    res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(20_000),
      headers: { "User-Agent": "Mozilla/5.0 (compatible; FunCampingsBot/1.0)", Accept: "image/*" },
      cache: "no-store",
    }).catch((e: Error) => {
      throw new Error(networkError(e, "De afbeelding", " Sla de afbeelding op en upload hem hier."));
    });
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      url = new URL(location, url);
      continue;
    }
    break;
  }
  if (!res?.ok) throw new Error(`De afbeelding kon niet worden opgehaald (${res?.status ?? "geen antwoord"}).`);
  const ext = IMAGE_TYPES[(res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase()];
  if (!ext) throw new Error("De link naar de afbeelding is geen jpg, png, webp, gif of avif.");
  const reader = res.body!.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 20 * 1024 * 1024) {
      await reader.cancel();
      throw new Error("De afbeelding is groter dan 20 MB.");
    }
    chunks.push(value);
  }
  return { bytes: Buffer.concat(chunks), ext };
}

const MAX_FOLLOW = 3;
const FOLLOW_TEXT = 15_000;

/** Fetches the linked pages the AI asked for (by number in page.links), as prompt sections. Pages that fail are skipped. */
export async function readLinkedPages(page: PageContent, picks: number[], fetcher: (url: string) => Promise<PageContent> = fetchPage): Promise<string[]> {
  const urls = [...new Set(picks)]
    .filter((i) => Number.isInteger(i) && i >= 0 && i < page.links.length)
    .slice(0, MAX_FOLLOW)
    .map((i) => page.links[i].url);
  const pages = await Promise.allSettled(urls.map((u) => fetcher(u)));
  return pages.flatMap((r, i) => {
    if (r.status !== "fulfilled") return [];
    const p = r.value;
    const ld = p.jsonLd.length ? `\nGestructureerde data (JSON-LD):\n${p.jsonLd.join("\n").slice(0, 5_000)}` : "";
    return [`--- Pagina ${urls[i]}${p.title ? ` (${p.title})` : ""} ---${ld}\n${p.text.slice(0, FOLLOW_TEXT)}`];
  });
}

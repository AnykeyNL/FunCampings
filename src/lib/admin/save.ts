import "server-only";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { AGE_POLICIES, AMENITIES, DOG_POLICIES, PROVINCES, SETTINGS } from "@/lib/amenities";
import { inNetherlands } from "@/lib/ai/extract-schema";
import { getDb } from "@/lib/db/client";
import { campings, type Source } from "@/lib/db/schema";
import { safeUrl, slugify, str } from "./form";
import { geocode } from "./geocode";

export const STATUSES = ["draft", "published", "archived"] as const;

const text = (max: number) => z.string().trim().max(max, `Een tekst is te lang (maximaal ${max} tekens).`);
const lines = z.array(z.string().trim().min(1).max(200)).max(8);

const campingInput = z.object({
  name: text(120).min(2, "Vul de naam in."),
  town: text(80).min(1, "Vul de plaats in."),
  province: z.enum(PROVINCES, "Kies een provincie."),
  address: text(200),
  agePolicy: z.enum(AGE_POLICIES),
  ageMin: z.number().int().min(0).max(99).nullable(),
  ageNoteNl: text(400),
  ageNoteEn: text(400),
  setting: z.enum(SETTINGS),
  dogs: z.enum(DOG_POLICIES),
  amenities: z.array(z.enum(AMENITIES)),
  descriptionNl: text(1500).min(10, "Schrijf een Nederlandse beschrijving."),
  descriptionEn: text(1500),
  highlightsNl: lines,
  highlightsEn: lines,
  pitchesNl: text(200),
  pitchesEn: text(200),
  seasonNl: text(200),
  seasonEn: text(200),
  priceNl: text(200),
  priceEn: text(200),
  noteNl: text(500),
  noteEn: text(500),
  status: z.enum(STATUSES),
  approx: z.boolean(),
});

const split = (v: string) =>
  v
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

/** "Naam | https://..." per line. */
function parseSources(v: string): Source[] {
  const out: Source[] = [];
  for (const line of split(v)) {
    const m = line.match(/^(?:(.*?)\s*\|\s*)?(https?:\/\/\S+)$/);
    const url = m && safeUrl(m[2]);
    if (!url) continue;
    out.push({ label: (m![1] || new URL(url).hostname.replace(/^www\./, "")).slice(0, 60), url });
  }
  return out.slice(0, 8);
}

export type Saved = { id: number; slug: string } | { error: string };

/** Validates the camping form and writes it. Callers check the login and refresh the public cache. */
export async function saveCamping(fd: FormData, id: number | null): Promise<Saved> {
  const db = getDb()!;
  const ageMinRaw = str(fd, "ageMin");
  const parsed = campingInput.safeParse({
    name: str(fd, "name"),
    town: str(fd, "town"),
    province: str(fd, "province"),
    address: str(fd, "address"),
    agePolicy: str(fd, "agePolicy"),
    ageMin: ageMinRaw ? Number(ageMinRaw) : null,
    ageNoteNl: str(fd, "ageNoteNl"),
    ageNoteEn: str(fd, "ageNoteEn"),
    setting: str(fd, "setting"),
    dogs: str(fd, "dogs"),
    amenities: fd.getAll("amenities").map(String),
    descriptionNl: str(fd, "descriptionNl"),
    descriptionEn: str(fd, "descriptionEn"),
    highlightsNl: split(str(fd, "highlightsNl")),
    highlightsEn: split(str(fd, "highlightsEn")),
    pitchesNl: str(fd, "pitchesNl"),
    pitchesEn: str(fd, "pitchesEn"),
    seasonNl: str(fd, "seasonNl"),
    seasonEn: str(fd, "seasonEn"),
    priceNl: str(fd, "priceNl"),
    priceEn: str(fd, "priceEn"),
    noteNl: str(fd, "noteNl"),
    noteEn: str(fd, "noteEn"),
    status: str(fd, "status"),
    approx: Boolean(fd.get("approx")),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Controleer het formulier." };
  const v = parsed.data;

  const websiteRaw = str(fd, "website");
  const website = websiteRaw ? safeUrl(websiteRaw) : "";
  if (website === null) return { error: "De website moet met http:// of https:// beginnen." };

  // Coordinates: typed by the editor, otherwise looked up from the address.
  let lat = Number(str(fd, "lat").replace(",", "."));
  let lng = Number(str(fd, "lng").replace(",", "."));
  if (!str(fd, "lat") || !str(fd, "lng") || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    const hit = await geocode([v.address, v.town].filter(Boolean).join(", "));
    if (!hit) return { error: "De plek op de kaart is niet gevonden. Controleer het adres of vul de coördinaten zelf in." };
    ({ lat, lng } = hit);
  }
  if (!inNetherlands(lat, lng)) return { error: "Deze coördinaten liggen niet in Nederland." };

  // Empty English fields fall back to Dutch, so the English site is never blank.
  const values = {
    ...v,
    descriptionEn: v.descriptionEn || v.descriptionNl,
    highlightsEn: v.highlightsEn.length ? v.highlightsEn : v.highlightsNl,
    pitchesEn: v.pitchesEn || v.pitchesNl,
    seasonEn: v.seasonEn || v.seasonNl,
    priceEn: v.priceEn || v.priceNl,
    noteEn: v.noteEn || v.noteNl,
    ageNoteEn: v.ageNoteEn || v.ageNoteNl,
    ageMin: v.agePolicy === "adults" ? v.ageMin : null,
    lat,
    lng,
    website,
    sources: parseSources(str(fd, "sources")),
    updatedAt: new Date(),
  };

  // The slug is the public address: made once from the name and then kept, so links keep working.
  if (id) {
    const [row] = await db.update(campings).set(values).where(eq(campings.id, id)).returning({ id: campings.id, slug: campings.slug });
    return row ?? { error: "Deze camping bestaat niet meer." };
  }
  const base = slugify(v.name.replace(/^(mini|natuur|stads)?camping\s+/i, "")) || slugify(v.name);
  let slug = base;
  for (let n = 2; ; n++) {
    const [taken] = await db.select({ id: campings.id }).from(campings).where(and(eq(campings.slug, slug), ne(campings.id, id ?? 0))).limit(1);
    if (!taken) break;
    slug = n === 2 ? `${base}-${slugify(v.town)}` : `${base}-${n}`;
  }
  const [row] = await db.insert(campings).values({ ...values, slug }).returning({ id: campings.id, slug: campings.slug });
  return row;
}

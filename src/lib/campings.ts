import "server-only";
import { asc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import seed from "../../data/campings.seed.json";
import type { AgePolicy, DogPolicy, Landscape } from "./amenities";
import { getDb } from "./db/client";
import { campings, photos, reviews, type Source } from "./db/schema";
import type { Locale } from "./i18n/config";

/** Cache tag on all public content; admin changes call updateTag(CONTENT_TAG). */
export const CONTENT_TAG = "content";

/** True when the site shows the built-in list instead of the database (local development). */
export const usingSeedContent = () => !process.env.DATABASE_URL;

type Text = Record<Locale, string>;
export type Photo = { id: number; url: string; width: number; height: number; caption: Text; credit: string };
export type Review = { id: number; author: string; rating: number; visited: string; title: Text; body: Text };
export type Camping = {
  slug: string;
  name: string;
  town: string;
  province: string;
  address: string;
  lat: number;
  lng: number;
  approx: boolean;
  agePolicy: AgePolicy;
  ageMin: number | null;
  ageNote: Text;
  setting: Landscape;
  dogs: DogPolicy;
  amenities: string[];
  description: Text;
  highlights: Record<Locale, string[]>;
  pitches: Text;
  season: Text;
  price: Text;
  note: Text;
  website: string;
  sources: Source[];
  photos: Photo[];
  reviews: Review[];
};

type Row = typeof campings.$inferSelect;
type SeedRow = (typeof seed)[number];

function shape(r: Row | SeedRow, p: Photo[] = [], v: Review[] = []): Camping {
  return {
    slug: r.slug,
    name: r.name,
    town: r.town,
    province: r.province,
    address: r.address,
    lat: r.lat,
    lng: r.lng,
    approx: r.approx,
    agePolicy: r.agePolicy as AgePolicy,
    ageMin: "ageMin" in r ? (r.ageMin ?? null) : null,
    ageNote: { nl: r.ageNoteNl, en: r.ageNoteEn },
    setting: r.setting as Landscape,
    dogs: r.dogs as DogPolicy,
    amenities: r.amenities,
    description: { nl: r.descriptionNl, en: r.descriptionEn },
    highlights: { nl: r.highlightsNl, en: r.highlightsEn },
    pitches: { nl: r.pitchesNl, en: r.pitchesEn },
    season: { nl: r.seasonNl, en: r.seasonEn },
    price: { nl: r.priceNl, en: r.priceEn },
    note: { nl: r.noteNl, en: r.noteEn },
    website: r.website,
    sources: r.sources,
    photos: p,
    reviews: v,
  };
}

/** All published campings with their photos and reviews, sorted by name. */
export async function getCampings(): Promise<Camping[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  const db = getDb();
  if (!db) return seed.map((s) => shape(s)).sort((a, b) => a.name.localeCompare(b.name, "nl"));
  const [rows, photoRows, reviewRows] = await Promise.all([
    db.select().from(campings).where(eq(campings.status, "published")).orderBy(asc(campings.name)),
    db.select().from(photos).orderBy(asc(photos.sortOrder), asc(photos.id)),
    db.select().from(reviews).where(eq(reviews.published, true)).orderBy(asc(reviews.id)),
  ]);
  return rows.map((r) =>
    shape(
      r,
      photoRows
        .filter((p) => p.campingId === r.id)
        .map((p) => ({ id: p.id, url: p.url, width: p.width, height: p.height, caption: { nl: p.captionNl, en: p.captionEn }, credit: p.credit })),
      reviewRows
        .filter((v) => v.campingId === r.id)
        .map((v) => ({ id: v.id, author: v.author, rating: v.rating, visited: v.visited, title: { nl: v.titleNl, en: v.titleEn }, body: { nl: v.bodyNl, en: v.bodyEn } })),
    ),
  );
}

export async function getCamping(slug: string): Promise<Camping | null> {
  return (await getCampings()).find((c) => c.slug === slug) ?? null;
}

/** Distance in whole kilometres between two points (good enough for "nearby"). */
export function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180;
  const x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r);
  const y = (b.lat - a.lat) * r;
  return Math.round(Math.hypot(x, y) * 6371);
}

export function averageRating(c: Camping): number | null {
  return c.reviews.length ? c.reviews.reduce((s, r) => s + r.rating, 0) / c.reviews.length : null;
}

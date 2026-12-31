import { boolean, doublePrecision, integer, jsonb, pgEnum, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

/** Only `published` campings are shown on the site. */
export const campingStatus = pgEnum("camping_status", ["draft", "published", "archived"]);
/** all = all ages welcome; adults = adults only; unknown = the camping does not say. */
export const agePolicy = pgEnum("age_policy", ["all", "adults", "unknown"]);
export const landscape = pgEnum("landscape", ["forest", "coast", "meadow", "lake", "city"]);
export const dogPolicy = pgEnum("dog_policy", ["yes", "no", "ask", "unknown"]);

export const candidateOrigin = pgEnum("candidate_origin", ["ai_search", "pasted_link"]);
export const candidateStatus = pgEnum("candidate_status", ["new", "approved", "rejected"]);
export const userRole = pgEnum("user_role", ["admin", "editor"]);

export type Source = { label: string; url: string };

/** One row per camping. Every text the visitor reads exists in Dutch (Nl) and English (En). */
export const campings = pgTable("campings", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  town: text("town").notNull(),
  province: text("province").notNull(),
  address: text("address").notNull().default(""),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  /** True when the pin is only roughly in the right place. */
  approx: boolean("approx").notNull().default(false),
  agePolicy: agePolicy("age_policy").notNull().default("unknown"),
  /** Minimum age when the camping publishes one (for example 18). */
  ageMin: integer("age_min"),
  ageNoteNl: text("age_note_nl").notNull().default(""),
  ageNoteEn: text("age_note_en").notNull().default(""),
  setting: landscape("setting").notNull().default("meadow"),
  dogs: dogPolicy("dogs").notNull().default("unknown"),
  /** Keys from src/lib/amenities.ts (pool, sauna, hottub, ...); the filters use these. */
  amenities: jsonb("amenities").$type<string[]>().notNull().default([]),
  descriptionNl: text("description_nl").notNull().default(""),
  descriptionEn: text("description_en").notNull().default(""),
  highlightsNl: jsonb("highlights_nl").$type<string[]>().notNull().default([]),
  highlightsEn: jsonb("highlights_en").$type<string[]>().notNull().default([]),
  pitchesNl: text("pitches_nl").notNull().default(""),
  pitchesEn: text("pitches_en").notNull().default(""),
  seasonNl: text("season_nl").notNull().default(""),
  seasonEn: text("season_en").notNull().default(""),
  priceNl: text("price_nl").notNull().default(""),
  priceEn: text("price_en").notNull().default(""),
  noteNl: text("note_nl").notNull().default(""),
  noteEn: text("note_en").notNull().default(""),
  website: text("website").notNull().default(""),
  sources: jsonb("sources").$type<Source[]>().notNull().default([]),
  status: campingStatus("status").notNull().default("published"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Photos of a camping; files live in UPLOADS_DIR and are served at /uploads/. */
export const photos = pgTable("photos", {
  id: serial("id").primaryKey(),
  campingId: integer("camping_id")
    .notNull()
    .references(() => campings.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  width: integer("width").notNull().default(0),
  height: integer("height").notNull().default(0),
  captionNl: text("caption_nl").notNull().default(""),
  captionEn: text("caption_en").notNull().default(""),
  credit: text("credit").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Reviews written in the admin. Rating is 1 to 5 tents. */
export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  campingId: integer("camping_id")
    .notNull()
    .references(() => campings.id, { onDelete: "cascade" }),
  author: text("author").notNull().default(""),
  rating: integer("rating").notNull(),
  /** Free text such as "juli 2026". */
  visited: text("visited").notNull().default(""),
  titleNl: text("title_nl").notNull().default(""),
  titleEn: text("title_en").notNull().default(""),
  bodyNl: text("body_nl").notNull().default(""),
  bodyEn: text("body_en").notNull().default(""),
  published: boolean("published").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One AI call (search or page reading), with tokens and cost. */
export const aiRuns = pgTable("ai_runs", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull().default("link"),
  provider: text("provider").notNull(),
  model: text("model").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  inputTokens: integer("input_tokens"),
  outputTokens: integer("output_tokens"),
  costCents: integer("cost_cents"),
  candidatesFound: integer("candidates_found"),
  error: text("error"),
});

/** A camping the AI proposes. Nothing here is public until an editor saves it as a camping. */
export const candidates = pgTable("candidates", {
  id: serial("id").primaryKey(),
  origin: candidateOrigin("origin").notNull(),
  /** What the editor typed: a camping name or a link. */
  query: text("query").notNull().default(""),
  rawUrl: text("raw_url"),
  extracted: jsonb("extracted").notNull(),
  confidence: doublePrecision("confidence"),
  status: candidateStatus("status").notNull().default("new"),
  aiRunId: integer("ai_run_id").references(() => aiRuns.id),
  reviewedBy: integer("reviewed_by").references(() => users.id),
  campingId: integer("camping_id").references(() => campings.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Key/value settings. API keys are stored encrypted (`encrypted = true`) and never sent to the browser. */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  encrypted: boolean("encrypted").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name"),
  role: userRole("role").notNull().default("editor"),
  /** scrypt hash, see src/lib/auth/password.ts. */
  passwordHash: text("password_hash"),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Admin login sessions. Only a SHA-256 hash of the cookie token is stored. */
export const sessions = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

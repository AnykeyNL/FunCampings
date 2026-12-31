CREATE TYPE "public"."age_policy" AS ENUM('all', 'adults', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."camping_status" AS ENUM('draft', 'published', 'archived');--> statement-breakpoint
CREATE TYPE "public"."candidate_origin" AS ENUM('ai_search', 'pasted_link');--> statement-breakpoint
CREATE TYPE "public"."candidate_status" AS ENUM('new', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."dog_policy" AS ENUM('yes', 'no', 'ask', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."landscape" AS ENUM('forest', 'coast', 'meadow', 'lake', 'city');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('admin', 'editor');--> statement-breakpoint
CREATE TABLE "ai_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" text DEFAULT 'link' NOT NULL,
	"provider" text NOT NULL,
	"model" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"input_tokens" integer,
	"output_tokens" integer,
	"cost_cents" integer,
	"candidates_found" integer,
	"error" text
);
--> statement-breakpoint
CREATE TABLE "campings" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"town" text NOT NULL,
	"province" text NOT NULL,
	"address" text DEFAULT '' NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"approx" boolean DEFAULT false NOT NULL,
	"age_policy" "age_policy" DEFAULT 'unknown' NOT NULL,
	"age_min" integer,
	"age_note_nl" text DEFAULT '' NOT NULL,
	"age_note_en" text DEFAULT '' NOT NULL,
	"setting" "landscape" DEFAULT 'meadow' NOT NULL,
	"dogs" "dog_policy" DEFAULT 'unknown' NOT NULL,
	"amenities" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"description_nl" text DEFAULT '' NOT NULL,
	"description_en" text DEFAULT '' NOT NULL,
	"highlights_nl" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"highlights_en" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"pitches_nl" text DEFAULT '' NOT NULL,
	"pitches_en" text DEFAULT '' NOT NULL,
	"season_nl" text DEFAULT '' NOT NULL,
	"season_en" text DEFAULT '' NOT NULL,
	"price_nl" text DEFAULT '' NOT NULL,
	"price_en" text DEFAULT '' NOT NULL,
	"note_nl" text DEFAULT '' NOT NULL,
	"note_en" text DEFAULT '' NOT NULL,
	"website" text DEFAULT '' NOT NULL,
	"sources" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" "camping_status" DEFAULT 'published' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "campings_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "candidates" (
	"id" serial PRIMARY KEY NOT NULL,
	"origin" "candidate_origin" NOT NULL,
	"query" text DEFAULT '' NOT NULL,
	"raw_url" text,
	"extracted" jsonb NOT NULL,
	"confidence" double precision,
	"status" "candidate_status" DEFAULT 'new' NOT NULL,
	"ai_run_id" integer,
	"reviewed_by" integer,
	"camping_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "photos" (
	"id" serial PRIMARY KEY NOT NULL,
	"camping_id" integer NOT NULL,
	"url" text NOT NULL,
	"width" integer DEFAULT 0 NOT NULL,
	"height" integer DEFAULT 0 NOT NULL,
	"caption_nl" text DEFAULT '' NOT NULL,
	"caption_en" text DEFAULT '' NOT NULL,
	"credit" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reviews" (
	"id" serial PRIMARY KEY NOT NULL,
	"camping_id" integer NOT NULL,
	"author" text DEFAULT '' NOT NULL,
	"rating" integer NOT NULL,
	"visited" text DEFAULT '' NOT NULL,
	"title_nl" text DEFAULT '' NOT NULL,
	"title_en" text DEFAULT '' NOT NULL,
	"body_nl" text DEFAULT '' NOT NULL,
	"body_en" text DEFAULT '' NOT NULL,
	"published" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"encrypted" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text,
	"role" "user_role" DEFAULT 'editor' NOT NULL,
	"password_hash" text,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "candidates" ADD CONSTRAINT "candidates_ai_run_id_ai_runs_id_fk" FOREIGN KEY ("ai_run_id") REFERENCES "public"."ai_runs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "candidates" ADD CONSTRAINT "candidates_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "candidates" ADD CONSTRAINT "candidates_camping_id_campings_id_fk" FOREIGN KEY ("camping_id") REFERENCES "public"."campings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "photos" ADD CONSTRAINT "photos_camping_id_campings_id_fk" FOREIGN KEY ("camping_id") REFERENCES "public"."campings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_camping_id_campings_id_fk" FOREIGN KEY ("camping_id") REFERENCES "public"."campings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
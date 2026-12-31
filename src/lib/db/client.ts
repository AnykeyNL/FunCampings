import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

let db: ReturnType<typeof drizzle<typeof schema>> | null = null;

/** Returns the database, or null when no DATABASE_URL is configured. */
export function getDb() {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!db) db = drizzle(postgres(url, { max: 5 }), { schema });
  return db;
}

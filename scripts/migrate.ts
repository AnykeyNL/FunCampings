/**
 * Brings the database up to date (`npm run db:migrate`): runs the SQL migrations in
 * drizzle/, and on a new database fills it with the starting list of campings from
 * data/campings.seed.json. Safe to run again: campings are only added when the table is empty.
 */
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import seed from "../data/campings.seed.json";
import { campings } from "../src/lib/db/schema";

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const client = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });
  const db = drizzle(client);
  try {
    await migrate(db, { migrationsFolder: "drizzle" });
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(campings);
    if (n === 0) {
      await db.insert(campings).values(seed.map((s) => ({ ...s, status: "published" }) as typeof campings.$inferInsert));
      console.log(`Database ready. Added the starting list of ${seed.length} campings.`);
    } else {
      console.log(`Database ready (${n} campings).`);
    }
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

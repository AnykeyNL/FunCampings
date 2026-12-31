import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { getDb } from "@/lib/db/client";

/** Health check for the hosting platform: the app answers and the database is reachable. */
export async function GET() {
  await connection();
  try {
    await getDb()?.execute(sql`select 1`);
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}

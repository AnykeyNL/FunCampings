import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt } from "drizzle-orm";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { sessions, users } from "@/lib/db/schema";

const COOKIE = "fc_session";
const MAX_AGE_DAYS = 30;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export type AdminUser = { id: number; email: string; name: string | null; role: "admin" | "editor" };

export async function createSession(userId: number) {
  const db = getDb();
  if (!db) throw new Error("No database configured");
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + MAX_AGE_DAYS * 86_400_000);
  await db.insert(sessions).values({ tokenHash: hash(token), userId, expiresAt });
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  const db = getDb();
  if (token && db) await db.delete(sessions).where(eq(sessions.tokenHash, hash(token)));
  jar.delete(COOKIE);
}

export async function getCurrentUser(): Promise<AdminUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  await connection(); // the session check reads the clock, so it always runs per request
  const db = getDb();
  if (!token || !db) return null;
  const [row] = await db
    .select({ id: users.id, email: users.email, name: users.name, role: users.role })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, hash(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  return row ?? null;
}

/** For admin pages and actions: returns the user or sends them to the login page. */
export async function requireUser(role?: "admin"): Promise<AdminUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  if (role && user.role !== role) redirect("/admin");
  return user;
}

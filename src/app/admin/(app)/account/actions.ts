"use server";

import { and, eq, ne } from "drizzle-orm";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { str, type FormState } from "@/lib/admin/form";
import { hashPassword, MIN_PASSWORD_LENGTH, verifyPassword } from "@/lib/auth/password";
import { requireUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { sessions, users } from "@/lib/db/schema";

export async function saveAccount(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const db = getDb()!;
  const name = str(fd, "name").slice(0, 80);
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  const [row] = await db.select().from(users).where(eq(users.id, user.id));
  if (!row) return { error: "Account niet gevonden." };
  if (next) {
    if (!(await verifyPassword(current, row.passwordHash))) return { error: "Het huidige wachtwoord klopt niet." };
    if (next.length < MIN_PASSWORD_LENGTH) return { error: `Kies een wachtwoord van minstens ${MIN_PASSWORD_LENGTH} tekens.` };
    if (next !== String(fd.get("repeat") ?? "")) return { error: "De twee nieuwe wachtwoorden zijn niet gelijk." };
    await db.update(users).set({ name: name || null, passwordHash: await hashPassword(next) }).where(eq(users.id, user.id));
    // Sign out everywhere else.
    const token = (await cookies()).get("fc_session")?.value ?? "";
    await db.delete(sessions).where(and(eq(sessions.userId, user.id), ne(sessions.tokenHash, createHash("sha256").update(token).digest("hex"))));
    return { ok: "Opgeslagen. Je bent op andere apparaten uitgelogd." };
  }
  await db.update(users).set({ name: name || null }).where(eq(users.id, user.id));
  return { ok: "Opgeslagen." };
}

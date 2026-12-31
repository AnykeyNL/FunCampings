"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { FormState } from "@/lib/admin/form";
import { verifyPassword } from "@/lib/auth/password";
import { clearAttempts, tooManyAttempts } from "@/lib/auth/rate-limit";
import { createSession, destroySession } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { users } from "@/lib/db/schema";

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const db = getDb();
  if (!db) return { error: "Er is geen database ingesteld." };
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const ip = (await headers()).get("x-real-ip") ?? "local";
  if (tooManyAttempts(`login:${ip}`) || tooManyAttempts(`login:${email}`)) {
    return { error: "Te veel pogingen. Probeer het over 15 minuten opnieuw." };
  }
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { error: "E-mailadres of wachtwoord klopt niet." };
  }
  clearAttempts(`login:${email}`);
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  await createSession(user.id);
  redirect(safeNext(String(fd.get("next") ?? "")));
}

export async function logout() {
  await destroySession();
  redirect("/admin/login");
}

/** Only paths inside the admin are allowed after login, never another site. */
function safeNext(next: string) {
  return /^\/admin\/[^/\\]/.test(next) ? next : "/admin";
}

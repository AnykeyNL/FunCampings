/**
 * Admin accounts from the command line (on the server: `sudo funcampings-admin ...`).
 *
 *   create-user <email> [--editor]   create an account (admin unless --editor) and print its password
 *   reset-password <email>           set a new random password and sign out everywhere
 *   list-users                       show all accounts
 */
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { sessions, users } from "../src/lib/db/schema";
import { generatePassword, hashPassword } from "../src/lib/auth/password";

async function main() {
  const [cmd, email, flag] = process.argv.slice(2);
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const client = postgres(process.env.DATABASE_URL, { max: 1 });
  const db = drizzle(client);
  try {
    if (cmd === "create-user" && email) {
      const password = generatePassword();
      const role = flag === "--editor" ? "editor" : "admin";
      await db.insert(users).values({ email: email.toLowerCase(), role, passwordHash: await hashPassword(password) });
      console.log(`Created ${role} ${email}\nPassword: ${password}\nSign in at /admin and change it under "Mijn account".`);
    } else if (cmd === "reset-password" && email) {
      const password = generatePassword();
      const [u] = await db
        .update(users)
        .set({ passwordHash: await hashPassword(password) })
        .where(eq(users.email, email.toLowerCase()))
        .returning({ id: users.id });
      if (!u) throw new Error(`No account for ${email}`);
      await db.delete(sessions).where(eq(sessions.userId, u.id));
      console.log(`New password for ${email}: ${password}`);
    } else if (cmd === "list-users") {
      for (const u of await db.select().from(users)) console.log(`${u.email}\t${u.role}\tlast login: ${u.lastLoginAt?.toISOString() ?? "never"}`);
    } else {
      console.log("Usage: create-user <email> [--editor] | reset-password <email> | list-users");
      process.exitCode = 2;
    }
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

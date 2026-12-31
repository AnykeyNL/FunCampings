import { redirect } from "next/navigation";
import { AdminForm } from "@/components/admin/AdminForm";
import { Text } from "@/components/admin/Fields";
import { getCurrentUser } from "@/lib/auth/session";
import { Logo } from "@/components/Icons";
import { getDb } from "@/lib/db/client";
import { login } from "./actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const back = next && /^\/admin\/[^/\\]/.test(next) ? next : "";
  if (await getCurrentUser()) redirect(back || "/admin");
  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center gap-6 px-5">
      <div>
        <Logo />
        <h1 className="mt-1 text-lg font-bold">Beheer</h1>
      </div>
      {!getDb() ? (
        <p className="rounded-xl bg-sand p-4 text-sm">Er is geen database ingesteld (DATABASE_URL), dus inloggen kan hier niet.</p>
      ) : (
        <AdminForm action={login} submitLabel="Inloggen" className="pop rounded-[var(--radius-card)] bg-paper p-5">
          <Text name="email" label="E-mailadres" type="email" required />
          <Text name="password" label="Wachtwoord" type="password" required />
          {back && <input type="hidden" name="next" value={back} />}
        </AdminForm>
      )}
      <p className="text-xs text-muted">
        Nog geen account? Maak het eerste account op de server met <code>sudo funcampings-admin create-user jij@voorbeeld.nl</code>.
      </p>
    </main>
  );
}

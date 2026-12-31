import Link from "next/link";
import { Logo } from "@/components/Icons";
import { requireUser } from "@/lib/auth/session";
import { logout } from "../login/actions";

const nav = [
  ["/admin", "Overzicht"],
  ["/admin/campings", "Campings"],
  ["/admin/inbox", "Toevoegen met AI"],
  ["/admin/settings", "AI-instellingen"],
  ["/admin/system", "Systeem"],
] as const;

export default async function AdminAppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="mx-auto flex max-w-6xl flex-wrap gap-6 px-5 py-5">
      <aside className="flex-[1_1_200px] md:max-w-[220px]">
        <Link href="/admin">
          <Logo />
        </Link>
        <p className="mb-4 mt-2 text-xs font-bold uppercase tracking-wide text-muted">Beheer</p>
        <nav aria-label="Beheer" className="flex flex-wrap gap-2 md:flex-col md:gap-1">
          {nav
            .filter(([href]) => user.role === "admin" || (href !== "/admin/settings" && href !== "/admin/system"))
            .map(([href, label]) => (
              <Link key={href} href={href} className="rounded-full bg-paper px-3 py-2 text-sm font-bold md:rounded-xl md:bg-transparent md:hover:bg-paper">
                {label}
              </Link>
            ))}
        </nav>
        <div className="mt-6 grid gap-1 text-sm text-muted">
          <span className="truncate">{user.email}</span>
          <Link href="/admin/account" className="font-bold text-link">
            Mijn account
          </Link>
          <form action={logout}>
            <button className="font-bold text-link">Uitloggen</button>
          </form>
          <Link href="/" className="font-bold text-link">
            Naar de site →
          </Link>
        </div>
      </aside>
      <main className="min-w-0 flex-[999_1_560px]">{children}</main>
    </div>
  );
}

import { requireUser } from "@/lib/auth/session";
import { count, eq } from "drizzle-orm";
import Link from "next/link";
import { getDb } from "@/lib/db/client";
import { campings, candidates, photos, reviews } from "@/lib/db/schema";

export default async function AdminHome() {
  await requireUser();
  const db = getDb()!;
  const [[c], [d], [i], [p], [r]] = await Promise.all([
    db.select({ n: count() }).from(campings).where(eq(campings.status, "published")),
    db.select({ n: count() }).from(campings).where(eq(campings.status, "draft")),
    db.select({ n: count() }).from(candidates).where(eq(candidates.status, "new")),
    db.select({ n: count() }).from(photos),
    db.select({ n: count() }).from(reviews),
  ]);
  const tiles: [string, number, string, string][] = [
    ["Campings op de site", c.n, "/admin/campings", "bg-sun"],
    ["Concepten", d.n, "/admin/campings", "bg-paper"],
    ["AI-suggesties om na te kijken", i.n, "/admin/inbox", "bg-orange-soft"],
    ["Foto's", p.n, "/admin/campings", "bg-paper"],
    ["Reviews", r.n, "/admin/campings", "bg-paper"],
  ];
  return (
    <div className="grid gap-6">
      <h1 className="text-4xl">Overzicht</h1>
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {tiles.map(([label, n, href, look]) => (
          <li key={label}>
            <Link href={href} className={`pop block rounded-[var(--radius-card)] p-4 ${look}`}>
              <span className="font-display block text-4xl">{n}</span>
              <span className="text-sm font-bold">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Link href="/admin/inbox" className="pop rounded-full bg-orange px-5 py-3 font-bold">
          Camping toevoegen met AI
        </Link>
        <Link href="/admin/campings/new" className="pop rounded-full bg-paper px-5 py-3 font-bold">
          Zelf een camping invullen
        </Link>
      </div>
      <p className="max-w-prose text-sm text-muted">
        Foto&apos;s en reviews voeg je toe op de pagina van een camping: open een camping onder Campings en scrol naar beneden.
      </p>
    </div>
  );
}

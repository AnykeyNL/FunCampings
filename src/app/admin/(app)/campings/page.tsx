import { requireUser } from "@/lib/auth/session";
import { asc, count } from "drizzle-orm";
import Link from "next/link";
import { StatusBadge } from "@/components/admin/Fields";
import { getDb } from "@/lib/db/client";
import { campings, photos, reviews } from "@/lib/db/schema";
import nl from "@/dictionaries/nl.json";

export default async function CampingsPage() {
  await requireUser();
  const db = getDb()!;
  const [rows, photoCounts, reviewCounts] = await Promise.all([
    db.select().from(campings).orderBy(asc(campings.name)),
    db.select({ id: photos.campingId, n: count() }).from(photos).groupBy(photos.campingId),
    db.select({ id: reviews.campingId, n: count() }).from(reviews).groupBy(reviews.campingId),
  ]);
  const p = new Map(photoCounts.map((x) => [x.id, x.n]));
  const r = new Map(reviewCounts.map((x) => [x.id, x.n]));
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl">Campings ({rows.length})</h1>
        <Link href="/admin/campings/new" className="pop rounded-full bg-orange px-5 py-2.5 font-bold">
          + Nieuwe camping
        </Link>
      </div>
      <ul className="grid gap-2">
        {rows.map((c) => (
          <li key={c.id}>
            <Link href={`/admin/campings/${c.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl bg-paper px-4 py-3 hover:bg-sand">
              <span>
                <span className="font-bold">{c.name}</span> <span className="text-sm text-muted">· {c.town}, {c.province}</span>
              </span>
              <span className="flex flex-wrap items-center gap-2 text-xs font-bold text-muted">
                <span>{nl.age[c.agePolicy]}</span>
                <span>{p.get(c.id) ?? 0} foto&apos;s</span>
                <span>{r.get(c.id) ?? 0} reviews</span>
                <StatusBadge status={c.status} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

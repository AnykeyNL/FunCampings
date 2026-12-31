import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminForm } from "@/components/admin/AdminForm";
import { Area, Fieldset, Row, Select, Text } from "@/components/admin/Fields";
import { TentRating } from "@/components/Icons";
import { requireUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { campings, photos, reviews } from "@/lib/db/schema";
import { addPhotosAction, coverPhotoAction, deleteCampingAction, deletePhotoAction, deleteReviewAction, saveReviewAction } from "../actions";
import { CampingForm } from "../CampingForm";

export default async function EditCampingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const user = await requireUser();
  const id = Number((await params).id);
  const { saved } = await searchParams;
  const db = getDb()!;
  const [c] = Number.isInteger(id) ? await db.select().from(campings).where(eq(campings.id, id)) : [];
  if (!c) notFound();
  const [pics, revs] = await Promise.all([
    db.select().from(photos).where(eq(photos.campingId, id)).orderBy(asc(photos.sortOrder), asc(photos.id)),
    db.select().from(reviews).where(eq(reviews.campingId, id)).orderBy(asc(reviews.id)),
  ]);
  const small = "rounded-full bg-sand px-3 py-1.5 text-sm font-bold";
  return (
    <div className="grid gap-6">
      <div>
        <Link href="/admin/campings" className="text-sm font-bold text-link">
          ← Alle campings
        </Link>
        <h1 className="mt-1 text-4xl">{c.name}</h1>
        {c.status === "published" && (
          <p className="mt-1 text-sm">
            <Link href={`/camping/${c.slug}`} className="font-bold text-link" target="_blank">
              Bekijk op de site ↗
            </Link>
          </p>
        )}
      </div>
      {saved && <p role="status" className="rounded-xl bg-[#dff3d8] px-4 py-3 text-sm font-bold text-[#2f6b1f]">Camping toegevoegd. Hieronder kun je foto&apos;s en reviews toevoegen.</p>}
      <CampingForm values={c} />

      <Fieldset legend={`Foto's (${pics.length})`}>
        {pics.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {pics.map((p, i) => (
              <li key={p.id} className="grid gap-2 rounded-xl border border-line p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={p.captionNl} className="aspect-[4/3] w-full rounded-lg object-cover" />
                <p className="text-xs text-muted">{[i === 0 ? "Bovenaan de pagina" : "", p.captionNl, p.credit && `Foto: ${p.credit}`].filter(Boolean).join(" · ")}</p>
                <div className="flex flex-wrap gap-2">
                  {i > 0 && (
                    <form action={coverPhotoAction}>
                      <input type="hidden" name="id" value={p.id} />
                      <button className={small}>Zet bovenaan</button>
                    </form>
                  )}
                  <form action={deletePhotoAction}>
                    <input type="hidden" name="id" value={p.id} />
                    <button className={`${small} text-pink-ink`}>Verwijder</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
        <AdminForm action={addPhotosAction} submitLabel="Foto's uploaden" pendingLabel="Uploaden…">
          <input type="hidden" name="campingId" value={c.id} />
          <div className="grid gap-1">
            <label htmlFor="files" className="text-sm font-bold">
              Kies foto&apos;s
            </label>
            <input id="files" name="files" type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/heic" multiple required className="text-sm" />
            <p className="text-xs text-muted">Maximaal 12 per keer en 20 MB per foto. Foto&apos;s worden verkleind en locatiegegevens worden verwijderd. Gebruik alleen foto&apos;s die je zelf hebt gemaakt of mag gebruiken.</p>
          </div>
          <Row>
            <Text name="captionNl" label="Bijschrift (NL)" />
            <Text name="captionEn" label="Bijschrift (EN)" />
          </Row>
          <Text name="credit" label="Fotograaf" />
        </AdminForm>
      </Fieldset>

      <Fieldset legend={`Reviews (${revs.length})`}>
        {revs.length > 0 && (
          <ul className="grid gap-3">
            {revs.map((r) => (
              <li key={r.id} className="grid gap-1 rounded-xl border border-line p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <TentRating value={r.rating} label={`${r.rating} van de 5`} />
                  <span className="text-xs text-muted">{[r.author, r.visited].filter(Boolean).join(" · ")}</span>
                </div>
                {r.titleNl && <p className="font-bold">{r.titleNl}</p>}
                <p className="whitespace-pre-line text-sm">{r.bodyNl}</p>
                <form action={deleteReviewAction}>
                  <input type="hidden" name="id" value={r.id} />
                  <button className={`${small} text-pink-ink`}>Verwijder</button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <AdminForm action={saveReviewAction} submitLabel="Review toevoegen">
          <input type="hidden" name="campingId" value={c.id} />
          <Row>
            <Select name="rating" label="Aantal tenten" value="4" options={[["5", "5 · geweldig"], ["4", "4 · erg leuk"], ["3", "3 · prima"], ["2", "2 · matig"], ["1", "1 · niet leuk"]]} />
            <Text name="visited" label="Bezocht" placeholder="juli 2027" />
          </Row>
          <Text name="author" label="Naam" value={user.name ?? ""} />
          <Row>
            <Text name="titleNl" label="Titel (NL)" />
            <Text name="titleEn" label="Titel (EN)" />
          </Row>
          <Row>
            <Area name="bodyNl" label="Review (NL)" rows={6} required />
            <Area name="bodyEn" label="Review (EN)" rows={6} hint="Leeg = de Nederlandse tekst." />
          </Row>
        </AdminForm>
      </Fieldset>

      {user.role === "admin" && (
        <details className="rounded-[var(--radius-card)] border border-line p-5">
          <summary className="cursor-pointer font-bold text-pink-ink">Camping verwijderen</summary>
          <p className="my-3 text-sm">Dit verwijdert de camping met alle foto&apos;s en reviews en kan niet ongedaan worden gemaakt. Zet de status op Gearchiveerd om hem alleen te verbergen.</p>
          <form action={deleteCampingAction}>
            <input type="hidden" name="id" value={c.id} />
            <button className="rounded-full bg-pink-ink px-5 py-2.5 font-bold text-white">Definitief verwijderen</button>
          </form>
        </details>
      )}
    </div>
  );
}

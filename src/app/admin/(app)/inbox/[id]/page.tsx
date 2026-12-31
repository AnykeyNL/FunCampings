import { requireUser } from "@/lib/auth/session";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { CandidateData } from "@/lib/ai/research";
import { getDb } from "@/lib/db/client";
import { candidates } from "@/lib/db/schema";
import { rejectCandidatesAction } from "../../campings/actions";
import { CampingForm, emptyCamping } from "../../campings/CampingForm";

export default async function CandidatePage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const id = Number((await params).id);
  const [c] = Number.isInteger(id) ? await getDb()!.select().from(candidates).where(eq(candidates.id, id)) : [];
  if (!c) notFound();
  const d = c.extracted as CandidateData;
  const done = c.status !== "new";
  return (
    <div className="grid gap-5">
      <div>
        <Link href="/admin/inbox" className="text-sm font-bold text-link">
          ← Toevoegen met AI
        </Link>
        <h1 className="mt-1 text-4xl">{d.name}</h1>
        <p className="text-sm text-muted">
          Voorstel van de AI voor “{c.query}” · zekerheid {Math.round((c.confidence ?? 0) * 100)}%
        </p>
      </div>
      {done ? (
        <p className="rounded-xl bg-sand p-4 text-sm font-bold">
          Dit voorstel is al {c.status === "approved" ? "opgeslagen als camping" : "weggegooid"}.{" "}
          {c.campingId && (
            <Link href={`/admin/campings/${c.campingId}`} className="text-link underline">
              Open de camping
            </Link>
          )}
        </p>
      ) : (
        <>
          <div className="grid gap-2 rounded-[var(--radius-card)] border-2 border-ink bg-orange-soft p-4 text-sm">
            <p className="font-bold">Lees dit na voordat je opslaat. De AI kan zich vergissen, vooral in leeftijd, prijzen en voorzieningen.</p>
            {d.notes && <p>{d.notes}</p>}
            {d.sources.length > 0 && (
              <p>
                Bronnen:{" "}
                {d.sources.map((s, i) => (
                  <span key={s.url}>
                    {i > 0 && ", "}
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-bold text-link underline">
                      {s.label || s.url}
                    </a>
                  </span>
                ))}
              </p>
            )}
          </div>
          <CampingForm
            candidateId={c.id}
            submitLabel="Goedkeuren en op de site zetten"
            values={{
              ...emptyCamping,
              ...d,
              province: d.province,
              lat: d.lat === -1 ? null : d.lat,
              lng: d.lng === -1 ? null : d.lng,
              ageMin: d.ageMin > 0 ? d.ageMin : null,
              approx: false,
              status: "published",
            }}
          />
          <form action={rejectCandidatesAction}>
            <input type="hidden" name="id" value={c.id} />
            <button className="rounded-full bg-sand px-5 py-2.5 font-bold">Weggooien</button>
          </form>
        </>
      )}
    </div>
  );
}

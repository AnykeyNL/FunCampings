import { requireUser } from "@/lib/auth/session";
import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { AdminForm } from "@/components/admin/AdminForm";
import { Area, Fieldset, Text } from "@/components/admin/Fields";
import type { CandidateData } from "@/lib/ai/research";
import { spentThisMonthCents } from "@/lib/ai/research";
import { getDb } from "@/lib/db/client";
import { aiRuns, candidates } from "@/lib/db/schema";
import { getSetting } from "@/lib/settings";
import { rejectCandidatesAction } from "../campings/actions";
import { researchAction } from "./actions";

// A search can take a few minutes.
export const maxDuration = 300;

export default async function InboxPage() {
  await requireUser();
  const db = getDb()!;
  const [open, runs, hasAnthropic, hasOpenai, spent, budget] = await Promise.all([
    db.select().from(candidates).where(eq(candidates.status, "new")).orderBy(desc(candidates.createdAt)),
    db.select().from(aiRuns).orderBy(desc(aiRuns.startedAt)).limit(8),
    getSetting("anthropicApiKey"),
    getSetting("openaiApiKey"),
    spentThisMonthCents(),
    getSetting("monthlyBudgetEur"),
  ]);
  return (
    <div className="grid gap-6">
      <h1 className="text-4xl">Toevoegen met AI</h1>
      <p className="max-w-prose text-sm text-muted">
        Typ de naam van een camping en de AI zoekt op internet uit wat voor camping het is: sfeer, leeftijd (alle leeftijden of alleen volwassenen),
        voorzieningen, prijs en adres. Je krijgt een ingevuld formulier dat je naleest en opslaat. Er komt niets op de site zonder dat jij het goedkeurt.
      </p>
      {!hasAnthropic && !hasOpenai ? (
        <p className="rounded-xl bg-orange-soft p-4 text-sm font-bold">
          Er is nog geen API-sleutel ingesteld. <Link href="/admin/settings" className="text-link underline">Stel die in onder AI-instellingen.</Link>
        </p>
      ) : (
        <AdminForm action={researchAction} submitLabel="Zoek uit met AI" pendingLabel="Bezig met zoeken en lezen… (kan een paar minuten duren)">
          <Fieldset legend="Welke camping?">
            <Text name="query" label="Naam van de camping, of een link" placeholder="Camping De Voorbeeldhoeve, Ommen   of   https://…" hint={hasAnthropic ? "Een naam met de plaats erbij werkt het best. Bij een link wordt alleen die website gelezen." : "Met alleen een OpenAI-sleutel werkt een link of geplakte tekst. Zoeken op naam gebruikt Claude."} />
            <Area name="text" label="Extra tekst (optioneel)" rows={3} hint="Plak hier tekst als een website niet gelezen kan worden, of voeg eigen aantekeningen toe." />
          </Fieldset>
        </AdminForm>
      )}

      <section className="grid gap-3">
        <h2 className="text-2xl">Na te kijken ({open.length})</h2>
        {open.length === 0 ? (
          <p className="text-sm text-muted">Geen openstaande suggesties.</p>
        ) : (
          <ul className="grid gap-2">
            {open.map((c) => {
              const d = c.extracted as CandidateData;
              return (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-paper px-4 py-3">
                  <Link href={`/admin/inbox/${c.id}`} className="min-w-0">
                    <span className="font-bold">{d.name}</span>{" "}
                    <span className="text-sm text-muted">
                      · {[d.town, d.province].filter(Boolean).join(", ")} · gezocht op “{c.query.slice(0, 60)}”
                    </span>
                  </Link>
                  <span className="flex items-center gap-2">
                    <Link href={`/admin/inbox/${c.id}`} className="rounded-full bg-orange px-4 py-1.5 text-sm font-bold">
                      Nakijken
                    </Link>
                    <form action={rejectCandidatesAction}>
                      <input type="hidden" name="id" value={c.id} />
                      <button className="rounded-full bg-sand px-4 py-1.5 text-sm font-bold">Weggooien</button>
                    </form>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="grid gap-2">
        <h2 className="text-2xl">Laatste AI-aanvragen</h2>
        <p className="text-sm text-muted">
          Deze maand uitgegeven: ongeveer ${(spent / 100).toFixed(2)}
          {budget ? ` (budget €${budget})` : ""}.
        </p>
        <ul className="grid gap-1 text-sm">
          {runs.map((r) => (
            <li key={r.id} className="rounded-xl bg-paper px-3 py-2">
              {r.startedAt.toLocaleString("nl-NL", { timeZone: "Europe/Amsterdam", dateStyle: "short", timeStyle: "short" })} · {r.kind === "search" ? "zoeken op naam" : "link lezen"} · {r.model} ·{" "}
              {r.error ? <span className="font-bold text-pink-ink">{r.error}</span> : r.finishedAt ? `gelukt${r.costCents !== null ? ` · ${r.costCents} cent` : ""}` : "bezig…"}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

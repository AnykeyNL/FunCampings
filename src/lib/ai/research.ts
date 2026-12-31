import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { eq, gte, sql } from "drizzle-orm";
import { slugify } from "@/lib/admin/form";
import { geocode } from "@/lib/admin/geocode";
import { getDb } from "@/lib/db/client";
import { aiRuns, campings, candidates } from "@/lib/db/schema";
import { getSetting } from "@/lib/settings";
import { campingExtractionSchema, inNetherlands, type CampingExtraction } from "./extract-schema";
import { fetchPage, MAX_TEXT, readLinkedPages, type PageContent } from "./fetch-page";
import { normaliseUrl } from "./links";
import { parseModelSetting } from "./models";
import { cost, DEFAULT_ANTHROPIC_MODEL, resolveModel, structuredCall } from "./run";

/** What is stored with a suggestion in the AI inbox. */
export type CandidateData = Omit<CampingExtraction, "followLinks" | "found"> & { duplicateOf?: string | null };

export type ResearchResult = { ok: true; id: number; notes: string } | { ok: false; error: string };

const HOUSE_STYLE = `Regels voor de teksten:
- Gebruik alleen wat in de bronnen staat. Verzin geen adressen, prijzen, data of voorzieningen: onbekend is "" (tekst) of -1 (getal).
- Schrijf in eigen woorden, kort, eerlijk en concreet, in het Nederlands én het Engels. Geen marketingtaal, geen emoji, geen uitroeptekens.
- De beschrijving gaat over de sfeer: wat voor camping is dit en voor wie? Noem ook een nadeel als bronnen dat melden (bijvoorbeeld verkeersgeluid).
- Leeftijd is belangrijk: zoek uit of kinderen welkom zijn (all), of de camping alleen voor volwassenen is (adults, met ageMin als er een leeftijd wordt genoemd), of dat het nergens staat (unknown).
- Voorzieningen (amenities) alleen aanvinken als een bron ze bevestigt.
- Schrijf in "notes" voor de redacteur wat onzeker was of wat je niet kon vinden.`;

const SEARCH_SYSTEM = `Je doet onderzoek voor FunCampings, een website met leuke, eigenzinnige campings in Nederland. Je krijgt de naam van een camping (soms met plaats). Zoek met de zoektool uit wat voor camping het is.

Zoek in elk geval naar: de officiële website; adres en plaats; of de camping voor alle leeftijden is of alleen voor volwassenen (18+, adults only, kindvrij) en of er een minimumleeftijd is; de sfeer; voorzieningen (zwembad, sauna, hottub, zwemwater, kampvuur, eten en drinken, huuraccommodaties, speelvoorzieningen, autovrij, honden); aantal plaatsen; seizoen; richtprijs per nacht.
Gebruik de eigen website van de camping en betrouwbare gidsen (bijvoorbeeld ANWB, Campercontact, Kampeermeneer, Natuurkampeerterreinen). Bestaan er meerdere campings met deze naam, kies dan de best passende en noem de andere.

Sluit af met een feitelijk onderzoeksverslag in gewone tekst: per onderwerp wat je vond en op welke pagina (volledige URL). Zeg er duidelijk bij wat je niet kon vinden. Geen inleiding en geen advies.`;

const EXTRACT_SYSTEM = `Je helpt de redactie van FunCampings, een website met leuke, eigenzinnige campings in Nederland. Je krijgt informatie over één camping: de tekst van een webpagina of een onderzoeksverslag. Zet die om naar één ingevulde campingkaart. Is het geen camping in Nederland, of is er niets bruikbaars, zet dan found op false en leg in notes uit waarom.

${HOUSE_STYLE}
- Ontbreken prijs, adres of voorzieningen en staat er in de linklijst een pagina die ze waarschijnlijk heeft, geef dan maximaal 3 linknummers in followLinks. Die pagina's krijg je daarna te lezen.`;

/** Spend this calendar month in USD cents, as logged per AI call. */
export async function spentThisMonthCents() {
  const start = new Date();
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);
  const [row] = await getDb()!
    .select({ total: sql<number>`coalesce(sum(${aiRuns.costCents}), 0)` })
    .from(aiRuns)
    .where(gte(aiRuns.startedAt, start));
  return Number(row?.total ?? 0);
}

type Usage = { inputTokens: number; outputTokens: number; costCents: number | null };
const add = (a: Usage, b: Usage): Usage => ({
  inputTokens: a.inputTokens + b.inputTokens,
  outputTokens: a.outputTokens + b.outputTokens,
  costCents: a.costCents === null || b.costCents === null ? null : a.costCents + b.costCents,
});

/** Lets Claude search the web for a camping by name and returns its research notes. */
async function searchTheWeb(name: string): Promise<{ report: string; usage: Usage; model: string }> {
  const apiKey = await getSetting("anthropicApiKey");
  if (!apiKey) throw new Error("Zoeken op naam gebruikt Claude met de zoektool: stel eerst een Anthropic API-sleutel in onder AI-instellingen. Een link plakken werkt ook met OpenAI.");
  const chosen = parseModelSetting(await getSetting("modelFast"));
  const model = chosen?.provider === "anthropic" ? chosen.model : DEFAULT_ANTHROPIC_MODEL;
  const client = new Anthropic({ apiKey, timeout: 300_000, maxRetries: 1 });
  const tools: Anthropic.Messages.ToolUnion[] = [
    { type: "web_search_20260318", name: "web_search", max_uses: 8, user_location: { type: "approximate", country: "NL", timezone: "Europe/Amsterdam" } },
  ];
  const messages: Anthropic.Messages.MessageParam[] = [{ role: "user", content: `Camping: ${name}\nLand: Nederland` }];
  let inputTokens = 0;
  let outputTokens = 0;
  let searches = 0;
  let report = "";
  try {
    for (let turn = 0; turn < 6; turn++) {
      const res = await client.messages.create({ model, max_tokens: 16000, system: SEARCH_SYSTEM, tools, messages });
      inputTokens += res.usage.input_tokens + (res.usage.cache_read_input_tokens ?? 0) + (res.usage.cache_creation_input_tokens ?? 0);
      outputTokens += res.usage.output_tokens;
      searches += res.usage.server_tool_use?.web_search_requests ?? 0;
      for (const block of res.content) if (block.type === "text") report += block.text;
      if (res.stop_reason === "pause_turn") {
        messages.push({ role: "assistant", content: res.content });
        continue;
      }
      if (res.stop_reason === "refusal") throw new Error("Het model weigerde de zoekopdracht.");
      break;
    }
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new Error("De Anthropic API-sleutel wordt geweigerd.");
    if (e instanceof Anthropic.NotFoundError) throw new Error("Het gekozen model bestaat niet (meer). Kies een ander model onder AI-instellingen.");
    if (e instanceof Anthropic.RateLimitError) throw new Error("Te veel verzoeken of tegoed op. Probeer het later opnieuw.");
    if (e instanceof Anthropic.APIError) throw new Error(`Anthropic gaf een fout (${e.status ?? "geen verbinding"}): ${e.message.slice(0, 200)}`);
    throw e;
  }
  if (report.trim().length < 80) throw new Error("De zoekronde leverde niets op. Probeer de naam met de plaats erbij, of plak een link.");
  const tokenCost = cost(model, inputTokens, outputTokens);
  // web search: $10 per 1000 searches = 1 cent each
  return { report, model, usage: { inputTokens, outputTokens, costCents: tokenCost === null ? null : tokenCost + searches } };
}

function pagePrompt(page: PageContent): string {
  const parts = [`Link: ${page.url}`];
  if (page.title) parts.push(`Titel: ${page.title}`);
  if (Object.keys(page.meta).length) parts.push(`Metadata:\n${Object.entries(page.meta).map(([k, v]) => `${k}: ${v}`).join("\n")}`);
  if (page.jsonLd.length) parts.push(`Gestructureerde data (JSON-LD):\n${page.jsonLd.join("\n").slice(0, 20_000)}`);
  parts.push(`Tekst van de pagina${page.truncated ? ` (alleen de eerste ${MAX_TEXT} tekens)` : ""}:\n${page.text}`);
  if (page.links.length) parts.push(`Links op de pagina (nummer: tekst — adres):\n${page.links.map((l, i) => `${i}: ${l.text || "(geen tekst)"} — ${l.url}`).join("\n")}`);
  return parts.join("\n\n");
}

const isLink = (s: string) => /^https?:\/\/\S+$/i.test(s);

/**
 * "Add with AI": the editor types a camping name (Claude searches the web) or pastes a link
 * (the page is read). The result lands in the AI inbox as a suggestion. Nothing is published
 * here; an editor checks the pre-filled form and saves it.
 */
export async function researchCamping(input: { query: string; pastedText: string }): Promise<ResearchResult> {
  const db = getDb()!;
  const query = input.query.trim();
  const pasted = input.pastedText.trim();
  if (!query && !pasted) return { ok: false, error: "Vul de naam van een camping in, of plak een link of tekst." };
  if (query.length > 300) return { ok: false, error: "De naam of link is te lang." };

  const budget = Number((await getSetting("monthlyBudgetEur")) ?? "");
  if (budget > 0 && (await spentThisMonthCents()) >= budget * 100) {
    return { ok: false, error: `Het maandbudget van €${budget} is op. Verhoog het onder AI-instellingen.` };
  }
  let writer;
  try {
    writer = await resolveModel("modelWriter");
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const byLink = isLink(query);
  const url = byLink ? normaliseUrl(query) : "";
  const [run] = await db
    .insert(aiRuns)
    .values({ kind: byLink || !query ? "link" : "search", provider: writer.provider, model: writer.model })
    .returning({ id: aiRuns.id });
  let usage: Usage = { inputTokens: 0, outputTokens: 0, costCents: 0 };
  const fail = async (error: string): Promise<ResearchResult> => {
    await db
      .update(aiRuns)
      .set({ finishedAt: new Date(), error, inputTokens: usage.inputTokens, outputTokens: usage.outputTokens, costCents: usage.costCents === null ? null : Math.ceil(usage.costCents) })
      .where(eq(aiRuns.id, run.id));
    return { ok: false, error };
  };

  try {
    const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Amsterdam" }).format(new Date());
    const parts = [`Vandaag is het ${today}.`];
    let page: PageContent | null = null;
    let fetchNote = "";
    if (byLink) {
      try {
        page = await fetchPage(url);
        parts.push(pagePrompt(page));
      } catch (e) {
        fetchNote = (e as Error).message;
        if (!pasted) return await fail(`${fetchNote} Plak de tekst van de pagina in het tekstveld en probeer het opnieuw.`);
      }
      if (page && page.text.length < 200 && page.jsonLd.length === 0 && !pasted) {
        return await fail("Op deze pagina staat bijna geen tekst. Kopieer de tekst van de pagina en plak die in het tekstveld.");
      }
    } else if (query) {
      const found = await searchTheWeb(query);
      usage = add(usage, found.usage);
      parts.push(`De redacteur zoekt: ${query}`, `Onderzoeksverslag (gemaakt met een zoekmachine):\n${found.report.slice(0, MAX_TEXT)}`);
    }
    if (pasted) parts.push(`Tekst geplakt door de redacteur:\n${pasted.slice(0, MAX_TEXT)}`);

    const userText = parts.join("\n\n");
    const call = (user: string) => structuredCall({ setting: "modelWriter", system: EXTRACT_SYSTEM, user, schema: campingExtractionSchema, schemaName: "camping" });
    let res = await call(userText);
    usage = add(usage, res);
    // Second pass: read the pages the AI asked for (prices, contact) and extract again.
    const extra = page ? await readLinkedPages(page, res.data.followLinks) : [];
    if (extra.length) {
      res = await call(
        [userText, `Je hebt gevraagd om deze pagina's te lezen voor ontbrekende details:\n\n${extra.join("\n\n")}`, "Geef nu het definitieve resultaat, aangevuld met wat je op deze pagina's vond. Laat followLinks leeg."].join("\n\n"),
      );
      usage = add(usage, res);
    }
    const d = res.data;
    if (!d.found || !d.name.trim()) return await fail(`Geen camping in Nederland gevonden. ${d.notes}`.trim());

    // Coordinates: the official address lookup (PDOK) is more exact than what a model remembers.
    const notes = [fetchNote && `Let op: ${fetchNote} Alleen de geplakte tekst is gebruikt.`, d.notes].filter(Boolean) as string[];
    let { lat, lng } = d;
    const hit = d.address || d.town ? await geocode([d.address, d.town].filter(Boolean).join(", ")) : null;
    if (hit) ({ lat, lng } = hit);
    else if (!inNetherlands(lat, lng)) {
      lat = -1;
      lng = -1;
    }
    if (lat === -1) notes.push("De plek op de kaart is niet gevonden: vul de coördinaten zelf in.");
    else if (!hit) notes.push("De coördinaten komen van de AI, niet van het adres: controleer de pin op de kaart.");

    const [existing] = await db.select({ slug: campings.slug }).from(campings).where(eq(campings.slug, slugify(d.name))).limit(1);
    if (existing) notes.push("Let op: er staat al een camping met deze naam op de site.");

    const { followLinks: _f, found: _x, ...fields } = d;
    void _f;
    void _x;
    const extracted: CandidateData = {
      ...fields,
      lat,
      lng,
      website: fields.website || (byLink ? new URL(url).origin : ""),
      sources: fields.sources.filter((s) => /^https?:\/\//.test(s.url)).slice(0, 5),
      notes: notes.join(" "),
      duplicateOf: existing?.slug ?? null,
    };
    const [created] = await db
      .insert(candidates)
      .values({ origin: byLink || !query ? "pasted_link" : "ai_search", query: query || "(geplakte tekst)", rawUrl: url || null, extracted, confidence: d.confidence, aiRunId: run.id })
      .returning({ id: candidates.id });
    await db
      .update(aiRuns)
      .set({ finishedAt: new Date(), inputTokens: usage.inputTokens, outputTokens: usage.outputTokens, costCents: usage.costCents === null ? null : Math.ceil(usage.costCents), candidatesFound: 1 })
      .where(eq(aiRuns.id, run.id));
    return { ok: true, id: created.id, notes: extracted.notes };
  } catch (e) {
    return await fail((e as Error).message);
  }
}

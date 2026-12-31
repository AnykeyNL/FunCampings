import { AdminForm } from "@/components/admin/AdminForm";
import { Fieldset, Row, Select, Text } from "@/components/admin/Fields";
import { listModels, type ModelList } from "@/lib/ai/models";
import { requireUser } from "@/lib/auth/session";
import { settingsOverview } from "@/lib/settings";
import { saveSettings } from "./actions";
import { TestKeyButton } from "./TestKeyButton";

export default async function SettingsPage() {
  await requireUser("admin");
  const [s, lists] = await Promise.all([settingsOverview(), listModels()]);
  const keyHint = (k: { isSet: boolean; updatedAt: Date | null }) =>
    k.isSet ? `Ingesteld op ${k.updatedAt?.toLocaleDateString("nl-NL")}. Laat leeg om te houden.` : "Nog niet ingesteld.";
  return (
    <div className="grid gap-5">
      <h1 className="text-4xl">AI-instellingen</h1>
      <p className="max-w-prose text-sm text-muted">
        Deze sleutels worden alleen in het beheer gebruikt om nieuwe campings op te zoeken en te beschrijven. De publieke site gebruikt geen AI.
        Sleutels worden versleuteld opgeslagen en zijn na het opslaan niet meer te zien.
      </p>
      <AdminForm action={saveSettings}>
        <Fieldset legend="API-sleutels">
          <div className="grid gap-2">
            <Text name="anthropicApiKey" label="Anthropic (Claude) API-sleutel" type="password" hint={keyHint(s.anthropicApiKey)} placeholder="sk-ant-…" />
            {s.anthropicApiKey.isSet && (
              <div className="flex flex-wrap items-center gap-4">
                <TestKeyButton provider="anthropic" />
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="anthropicApiKeyRemove" /> Verwijderen
                </label>
              </div>
            )}
          </div>
          <div className="grid gap-2">
            <Text name="openaiApiKey" label="OpenAI API-sleutel (optioneel)" type="password" hint={keyHint(s.openaiApiKey)} placeholder="sk-…" />
            {s.openaiApiKey.isSet && (
              <div className="flex flex-wrap items-center gap-4">
                <TestKeyButton provider="openai" />
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="openaiApiKeyRemove" /> Verwijderen
                </label>
              </div>
            )}
          </div>
        </Fieldset>
        <Fieldset legend="Modellen en budget">
          {lists.length === 0 ? (
            <p className="rounded-xl bg-sand p-4 text-sm">Sla eerst een API-sleutel op; daarna kun je hier kiezen uit de modellen die bij die sleutel horen.</p>
          ) : (
            <>
              {lists
                .filter((l) => l.error)
                .map((l) => (
                  <p key={l.provider} className="rounded-xl bg-[#fde2e7] p-3 text-sm font-bold text-pink-ink">
                    Modellen van {providerName[l.provider]} konden niet worden opgehaald: {l.error}.
                  </p>
                ))}
              <Row>
                <ModelSelect name="modelFast" label="Model voor zoeken op internet" hint="Zoekt met Claude op internet naar een camping (alleen Anthropic)." value={s.modelFast.value} lists={lists} />
                <ModelSelect name="modelWriter" label="Model voor lezen en schrijven" hint="Leest de gevonden informatie en schrijft de teksten." value={s.modelWriter.value} lists={lists} />
              </Row>
            </>
          )}
          <Text name="monthlyBudgetEur" label="Maximaal per maand (€)" hint="De AI-zoekfunctie stopt als dit bedrag bereikt is. Leeg = geen limiet." value={s.monthlyBudgetEur.value} />
        </Fieldset>
      </AdminForm>
    </div>
  );
}

const providerName = { anthropic: "Anthropic (Claude)", openai: "OpenAI" } as const;

/** A dropdown of the models the saved keys can use, grouped per provider (newest first). */
function ModelSelect({ name, label, hint, value, lists }: { name: string; label: string; hint: string; value: string | null; lists: ModelList[] }) {
  const known = lists.some((l) => l.models.some((m) => m.value === value));
  const options: [string, string][] = [["", "Standaard"]];
  if (value && !known) options.push([value, `${value} (niet meer beschikbaar)`]);
  const groups = lists
    .filter((l) => l.models.length > 0)
    .map((l) => ({ label: providerName[l.provider], options: l.models.map((m): [string, string] => [m.value, m.label]) }));
  return <Select name={name} label={label} hint={hint} value={value ?? ""} options={options} groups={groups} />;
}

"use server";

import { revalidatePath } from "next/cache";
import { str, type FormState } from "@/lib/admin/form";
import { requireUser } from "@/lib/auth/session";
import { getSetting, setSetting } from "@/lib/settings";

export async function saveSettings(_: FormState, fd: FormData): Promise<FormState> {
  await requireUser("admin");
  if (!process.env.ENCRYPTION_KEY) return { error: "ENCRYPTION_KEY ontbreekt in de serverinstellingen." };
  // Key fields are only written when something new is typed; "remove" clears them.
  for (const name of ["anthropicApiKey", "openaiApiKey"] as const) {
    const value = str(fd, name);
    if (fd.get(`${name}Remove`)) await setSetting(name, null);
    else if (value) await setSetting(name, value);
  }
  for (const name of ["modelFast", "modelWriter"] as const) {
    const model = str(fd, name);
    if (model && !/^(anthropic|openai)\/\S+$/.test(model)) return { error: "Kies een model uit de lijst." };
    await setSetting(name, model);
  }
  const budget = str(fd, "monthlyBudgetEur").replace(",", ".");
  if (budget && !(Number(budget) >= 0)) return { error: "Budget moet een getal zijn." };
  await setSetting("monthlyBudgetEur", budget);
  revalidatePath("/admin/settings");
  return { ok: "Opgeslagen." };
}

/** Checks a saved key with a cheap call that lists models. */
export async function testKey(provider: "anthropic" | "openai"): Promise<{ ok: boolean; message: string }> {
  await requireUser("admin");
  const key = await getSetting(provider === "anthropic" ? "anthropicApiKey" : "openaiApiKey");
  if (!key) return { ok: false, message: "Geen sleutel opgeslagen." };
  const res = await fetch(provider === "anthropic" ? "https://api.anthropic.com/v1/models" : "https://api.openai.com/v1/models", {
    headers: provider === "anthropic" ? { "x-api-key": key, "anthropic-version": "2023-06-01" } : { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  }).catch(() => null);
  if (!res) return { ok: false, message: "Geen verbinding met de provider." };
  if (res.ok) return { ok: true, message: "Sleutel werkt." };
  return { ok: false, message: res.status === 401 ? "Sleutel wordt geweigerd (ongeldig of ingetrokken)." : `Provider antwoordt met fout ${res.status}.` };
}

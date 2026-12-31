import "server-only";
import { eq, inArray } from "drizzle-orm";
import { decrypt, encrypt } from "@/lib/crypto";
import { getDb } from "@/lib/db/client";
import { settings } from "@/lib/db/schema";

/** Settings the admin can change. Secret ones are stored encrypted and never sent to the browser. */
export const SETTING_KEYS = {
  anthropicApiKey: { key: "ai.anthropic.api_key", secret: true },
  openaiApiKey: { key: "ai.openai.api_key", secret: true },
  // "<provider>/<model id>", e.g. "anthropic/claude-opus-5-6"; empty = built-in default
  modelFast: { key: "ai.model.fast", secret: false },
  modelWriter: { key: "ai.model.writer", secret: false },
  monthlyBudgetEur: { key: "ai.monthly_budget_eur", secret: false },
} as const;
export type SettingName = keyof typeof SETTING_KEYS;

export async function getSetting(name: SettingName): Promise<string | null> {
  const db = getDb();
  if (!db) return null;
  const { key, secret } = SETTING_KEYS[name];
  const [row] = await db.select().from(settings).where(eq(settings.key, key));
  if (!row) return null;
  return secret ? decrypt(row.value) : row.value;
}

export async function setSetting(name: SettingName, value: string | null) {
  const db = getDb()!;
  const { key, secret } = SETTING_KEYS[name];
  if (value === null || value === "") {
    await db.delete(settings).where(eq(settings.key, key));
    return;
  }
  const stored = secret ? encrypt(value) : value;
  await db
    .insert(settings)
    .values({ key, value: stored, encrypted: secret })
    .onConflictDoUpdate({ target: settings.key, set: { value: stored, encrypted: secret, updatedAt: new Date() } });
}

/** For the settings page: plain values, and for secrets only whether they are set and when. */
export async function settingsOverview() {
  const db = getDb()!;
  const rows = await db.select().from(settings).where(inArray(settings.key, Object.values(SETTING_KEYS).map((s) => s.key)));
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const out = {} as Record<SettingName, { value: string | null; isSet: boolean; updatedAt: Date | null }>;
  for (const [name, { key, secret }] of Object.entries(SETTING_KEYS) as [SettingName, { key: string; secret: boolean }][]) {
    const row = byKey.get(key);
    out[name] = { value: row && !secret ? row.value : null, isSet: Boolean(row), updatedAt: row?.updatedAt ?? null };
  }
  return out;
}

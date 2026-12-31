import "server-only";
import { getSetting } from "@/lib/settings";

export type Provider = "anthropic" | "openai";
export type ModelOption = { value: string; label: string };
export type ModelList = { provider: Provider; models: ModelOption[]; error?: string };

/** Model settings are stored as "<provider>/<model id>", so each task can use either provider. */
export function parseModelSetting(v: string | null | undefined): { provider: Provider; model: string } | null {
  const m = v?.match(/^(anthropic|openai)\/(.+)$/);
  return m ? { provider: m[1] as Provider, model: m[2] } : null;
}

// OpenAI lists every model type; keep the text/chat ones.
const OPENAI_SKIP = /(audio|realtime|tts|transcribe|whisper|search|image|embedding|instruct|moderation|dall-e|davinci|babbage|computer-use|codex)/;

/** Asks each provider with a saved key which models this key can use. */
export async function listModels(): Promise<ModelList[]> {
  const [anthropicKey, openaiKey] = await Promise.all([getSetting("anthropicApiKey"), getSetting("openaiApiKey")]);
  const jobs: Promise<ModelList>[] = [];
  if (anthropicKey) jobs.push(fetchAnthropic(anthropicKey));
  if (openaiKey) jobs.push(fetchOpenAI(openaiKey));
  return Promise.all(jobs);
}

async function getJson(url: string, headers: Record<string, string>) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(8_000), cache: "no-store" });
  if (!res.ok) throw new Error(res.status === 401 ? "sleutel wordt geweigerd" : `fout ${res.status}`);
  return res.json();
}

async function fetchAnthropic(key: string): Promise<ModelList> {
  try {
    const body = (await getJson("https://api.anthropic.com/v1/models?limit=1000", {
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    })) as { data: { id: string; display_name?: string; created_at?: string }[] };
    const models = body.data
      .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""))
      .map((m) => ({ value: `anthropic/${m.id}`, label: m.display_name ? `${m.display_name} (${m.id})` : m.id }));
    return { provider: "anthropic", models };
  } catch (e) {
    return { provider: "anthropic", models: [], error: e instanceof Error ? e.message : "geen verbinding" };
  }
}

async function fetchOpenAI(key: string): Promise<ModelList> {
  try {
    const body = (await getJson("https://api.openai.com/v1/models", { Authorization: `Bearer ${key}` })) as {
      data: { id: string; created?: number }[];
    };
    const models = body.data
      .filter((m) => /^(gpt-|o\d|chatgpt-)/.test(m.id) && !OPENAI_SKIP.test(m.id))
      .sort((a, b) => (b.created ?? 0) - (a.created ?? 0))
      .map((m) => ({ value: `openai/${m.id}`, label: m.id }));
    return { provider: "openai", models };
  } catch (e) {
    return { provider: "openai", models: [], error: e instanceof Error ? e.message : "geen verbinding" };
  }
}

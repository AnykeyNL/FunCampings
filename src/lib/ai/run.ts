import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import type { z } from "zod";
import { getSetting } from "@/lib/settings";
import { parseModelSetting, type Provider } from "./models";

export const DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-6";

export type AiResult<T> = { data: T; provider: Provider; model: string; inputTokens: number; outputTokens: number; costCents: number | null };

/** USD per million tokens (input, output) for known Anthropic models; others are logged without cost. */
const PRICES: [RegExp, number, number][] = [
  [/^claude-fable-5-2/, 8, 40],
  [/^claude-(fable|mythos)-5/, 10, 50],
  [/^claude-opus-5-[56]/, 4, 20],
  [/^claude-opus-(5|4)/, 5, 25],
  [/^claude-sonnet-5/, 2, 10],
  [/^claude-sonnet-4/, 3, 15],
  [/^claude-haiku-5-5/, 0.1, 0.5],
  [/^claude-haiku-4/, 1, 5],
];

/** Cost in USD cents for known Anthropic models, else null. */
export function cost(model: string, input: number, output: number) {
  const p = PRICES.find(([re]) => re.test(model));
  return p ? Math.round(((input * p[1] + output * p[2]) / 1_000_000) * 100 * 100) / 100 : null;
}

/** Which provider and model to use for a task, from the AI settings. */
export async function resolveModel(setting: "modelFast" | "modelWriter") {
  const chosen = parseModelSetting(await getSetting(setting));
  if (chosen) return chosen;
  if (await getSetting("anthropicApiKey")) return { provider: "anthropic" as const, model: DEFAULT_ANTHROPIC_MODEL };
  if (await getSetting("openaiApiKey")) throw new Error("Kies onder AI-instellingen welk OpenAI-model gebruikt moet worden.");
  throw new Error("Er is nog geen API-sleutel ingesteld (AI-instellingen).");
}

/** One structured-output call: system prompt + user text in, validated JSON out. */
export async function structuredCall<S extends z.ZodType>(opts: {
  setting: "modelFast" | "modelWriter";
  system: string;
  user: string;
  schema: S;
  schemaName: string;
}): Promise<AiResult<z.infer<S>>> {
  const { provider, model } = await resolveModel(opts.setting);

  if (provider === "anthropic") {
    const apiKey = await getSetting("anthropicApiKey");
    if (!apiKey) throw new Error("Er is geen Anthropic API-sleutel ingesteld.");
    const client = new Anthropic({ apiKey, timeout: 100_000, maxRetries: 1 });
    // Effort exists on current models only; reading and rewriting needs some care but no deep reasoning.
    const supportsEffort = /^claude-(opus|sonnet|haiku|fable|mythos)-(5|4-[6-9])/.test(model) && !/^claude-haiku-4/.test(model);
    try {
      const res = await client.messages.parse({
        model,
        max_tokens: 16000,
        system: opts.system,
        messages: [{ role: "user", content: opts.user }],
        output_config: { format: zodOutputFormat(opts.schema), ...(supportsEffort ? { effort: "medium" as const } : {}) },
      });
      if (res.stop_reason === "refusal") throw new Error("Het model weigerde dit te verwerken.");
      if ((res.stop_reason as string) === "schema_enforcement_failed") throw new Error("Het model gaf een antwoord in een onjuiste vorm. Probeer het opnieuw.");
      if (res.stop_reason === "max_tokens") throw new Error("Het antwoord van het model was te lang en is afgebroken.");
      if (!res.parsed_output) throw new Error("Het model gaf geen bruikbaar antwoord.");
      const { input_tokens, output_tokens } = res.usage;
      return { data: res.parsed_output, provider, model, inputTokens: input_tokens, outputTokens: output_tokens, costCents: cost(model, input_tokens, output_tokens) };
    } catch (e) {
      throw friendly(e);
    }
  }

  const apiKey = await getSetting("openaiApiKey");
  if (!apiKey) throw new Error("Er is geen OpenAI API-sleutel ingesteld.");
  const client = new OpenAI({ apiKey, timeout: 100_000, maxRetries: 1 });
  try {
    const res = await client.chat.completions.parse({
      model,
      messages: [
        { role: "system", content: opts.system },
        { role: "user", content: opts.user },
      ],
      response_format: zodResponseFormat(opts.schema, opts.schemaName),
    });
    const msg = res.choices[0]?.message;
    if (msg?.refusal) throw new Error("Het model weigerde dit te verwerken.");
    if (!msg?.parsed) throw new Error("Het model gaf geen bruikbaar antwoord.");
    return {
      data: msg.parsed as z.infer<S>,
      provider,
      model,
      inputTokens: res.usage?.prompt_tokens ?? 0,
      outputTokens: res.usage?.completion_tokens ?? 0,
      costCents: null,
    };
  } catch (e) {
    throw friendly(e);
  }
}

function friendly(e: unknown): Error {
  if (e instanceof Anthropic.AuthenticationError || e instanceof OpenAI.AuthenticationError) return new Error("De API-sleutel wordt geweigerd.");
  if (e instanceof Anthropic.NotFoundError || e instanceof OpenAI.NotFoundError) return new Error("Het gekozen model bestaat niet (meer). Kies een ander model onder AI-instellingen.");
  if (e instanceof Anthropic.RateLimitError || e instanceof OpenAI.RateLimitError) return new Error("Te veel verzoeken of tegoed op. Probeer het later opnieuw of kijk je account na.");
  if (e instanceof Anthropic.APIError) return new Error(`Anthropic gaf een fout (${e.status ?? "geen verbinding"}): ${e.message.slice(0, 200)}`);
  if (e instanceof OpenAI.APIError) return new Error(`OpenAI gaf een fout (${e.status ?? "geen verbinding"}): ${e.message.slice(0, 200)}`);
  return e instanceof Error ? e : new Error(String(e));
}

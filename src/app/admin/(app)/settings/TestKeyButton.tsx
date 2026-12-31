"use client";

import { useState, useTransition } from "react";
import { testKey } from "./actions";

export function TestKeyButton({ provider }: { provider: "anthropic" | "openai" }) {
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => start(async () => setResult(await testKey(provider)))} className="rounded-full bg-sand px-3 py-1.5 text-sm font-bold">
        {pending ? "Testen…" : "Test sleutel"}
      </button>
      {result && <span className={`text-sm font-bold ${result.ok ? "text-[#2f6b1f]" : "text-pink-ink"}`}>{result.message}</span>}
    </span>
  );
}

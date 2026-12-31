"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { UpdateCheck, UpdateStatus } from "@/lib/system/updates";
import { checkAction, updateAction } from "./actions";

const stateLabel: Record<UpdateStatus["state"], string> = {
  running: "Bezig met updaten…",
  up_to_date: "Al up-to-date",
  updated: "Bijgewerkt",
  failed: "Mislukt",
};

export function SystemPanel({ status, log, installed }: { status: UpdateStatus | null; log: string; installed: boolean }) {
  const router = useRouter();
  const [check, setCheck] = useState<UpdateCheck | { error: string } | null>(null);
  const [requestedAt, setRequestedAt] = useState<number | null>(null);
  const [pending, start] = useTransition();
  // After "Nu updaten" we wait until the updater has written a status that started after the click.
  const requested = requestedAt !== null && !(status && Date.parse(status.startedAt) >= requestedAt - 5_000);
  const running = status?.state === "running" || requested;

  // While an update runs, refresh every 3 seconds. The site restarts near the end,
  // so a refresh may fail briefly; the next one picks it up again.
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(t);
  }, [running, router]);

  if (!installed) {
    return <p className="rounded-xl bg-sand p-4 text-sm">Updaten kan alleen op een server die met deploy/install.sh is geïnstalleerd.</p>;
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={pending || running}
          onClick={() => start(async () => setCheck(await checkAction()))}
          className="min-h-12 rounded-full bg-sand px-5 font-bold disabled:opacity-60"
        >
          {pending ? "Controleren…" : "Controleer op updates"}
        </button>
        {check && "available" in check && check.available && (
          <button
            type="button"
            disabled={running}
            onClick={() =>
              start(async () => {
                const r = await updateAction();
                if (r.ok) setRequestedAt(Date.now());
                router.refresh();
              })
            }
            className="min-h-12 rounded-full bg-ink px-5 font-bold text-cream disabled:opacity-60"
          >
            Nu updaten
          </button>
        )}
      </div>

      {check && "error" in check && <p className="rounded-xl bg-[#fde2e7] p-4 text-sm font-bold text-pink-ink">{check.error}</p>}
      {check && "available" in check && !check.available && <p className="rounded-xl bg-[#dff3d8] p-4 text-sm font-bold text-[#2f6b1f]">Je hebt de nieuwste versie.</p>}
      {check && "commits" in check && check.available && (
        <div className="rounded-[var(--radius-card)] bg-paper p-5">
          <p className="mb-2 font-bold">
            {check.commits.length} nieuwe wijziging{check.commits.length === 1 ? "" : "en"} beschikbaar
          </p>
          <ul className="grid gap-1 text-sm">
            {check.commits.map((c) => (
              <li key={c.sha}>
                <span className="font-mono text-xs text-muted">{c.sha.slice(0, 7)}</span> {c.subject}{" "}
                <span className="text-muted">({c.date.slice(0, 10)})</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(status || requested) && (
        <div className="rounded-[var(--radius-card)] bg-paper p-5">
          <p className="font-bold">
            Laatste update: {requested && status?.state !== "running" ? "wordt gestart…" : status ? stateLabel[status.state] : ""}
          </p>
          {status && (
            <p className="text-sm text-muted">
              {status.message} · {new Date(status.updatedAt).toLocaleString("nl-NL")}
            </p>
          )}
          {log && (
            <details className="mt-3" open={running || status?.state === "failed"}>
              <summary className="cursor-pointer text-sm font-bold">Logboek</summary>
              <pre className="mt-2 max-h-80 overflow-auto rounded-xl bg-ink p-3 text-xs text-cream">{log}</pre>
            </details>
          )}
        </div>
      )}
    </div>
  );
}

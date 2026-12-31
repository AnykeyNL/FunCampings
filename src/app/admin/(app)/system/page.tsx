import { requireUser } from "@/lib/auth/session";
import { currentRevision, getUpdateStatus } from "@/lib/system/updates";
import { SystemPanel } from "./SystemPanel";

export default async function SystemPage() {
  await requireUser("admin");
  const [revision, { status, log }] = await Promise.all([currentRevision(), getUpdateStatus()]);
  return (
    <div className="grid gap-5">
      <h1 className="text-4xl">Systeem</h1>
      <p className="text-sm text-muted">
        Geïnstalleerde versie: <span className="font-mono">{revision ? revision.slice(0, 7) : "onbekend (ontwikkelomgeving)"}</span>
      </p>
      <SystemPanel status={status} log={log} installed={Boolean(revision && process.env.UPDATE_REQUEST_FILE)} />
      <p className="text-xs text-muted">
        Een update bouwt de nieuwe versie naast de huidige. Lukt dat niet, dan blijft de site op de huidige versie draaien. Start de nieuwe
        versie niet goed op, dan wordt automatisch teruggeschakeld.
      </p>
    </div>
  );
}

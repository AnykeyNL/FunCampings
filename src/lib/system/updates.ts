import "server-only";
import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

/**
 * Self-update support for the admin "System" page. The installer (deploy/install.sh)
 * sets these variables; in development they are missing and updates are unavailable.
 * The app itself never installs anything: it only checks the repo and drops a request
 * file. A root-run systemd unit (funcampings-update.path) then builds the new version,
 * switches over, and rolls back if the new version does not start.
 */
const cfg = () => ({
  repoDir: process.env.FUNCAMPINGS_REPO_DIR,
  releaseDir: process.env.FUNCAMPINGS_RELEASE_DIR,
  branch: process.env.UPDATE_BRANCH ?? "main",
  requestFile: process.env.UPDATE_REQUEST_FILE,
  statusFile: process.env.UPDATE_STATUS_FILE,
  logFile: process.env.UPDATE_LOG_FILE,
});

export type Commit = { sha: string; date: string; subject: string };
export type UpdateCheck =
  | { available: false; reason: "not_installed" }
  | { available: boolean; current: string; latest: string; commits: Commit[] };
export type UpdateStatus = {
  state: "running" | "up_to_date" | "updated" | "failed";
  message: string;
  from: string;
  to: string;
  startedAt: string;
  updatedAt: string;
};

const git = (repo: string, ...args: string[]) =>
  run("git", ["-C", repo, ...args], { timeout: 60_000 }).then((r) => r.stdout.trim());

export async function currentRevision(): Promise<string | null> {
  const { releaseDir } = cfg();
  if (!releaseDir) return null;
  return readFile(join(releaseDir, "REVISION"), "utf8").then((s) => s.trim(), () => null);
}

/** Fetches the branch and lists commits that are not installed yet. */
export async function checkForUpdates(): Promise<UpdateCheck> {
  const { repoDir, branch } = cfg();
  const current = await currentRevision();
  if (!repoDir || !current) return { available: false, reason: "not_installed" };

  await git(repoDir, "fetch", "--quiet", "origin", branch);
  const latest = await git(repoDir, "rev-parse", `origin/${branch}`);
  const log = await git(repoDir, "log", "--format=%H%x09%cI%x09%s", "--max-count=50", `${current}..${latest}`);
  const commits = log
    ? log.split("\n").map((line) => {
        const [sha, date, ...subject] = line.split("\t");
        return { sha, date, subject: subject.join("\t") };
      })
    : [];
  return { available: current !== latest, current, latest, commits };
}

/** Asks the updater to run. Only call this from an authenticated admin action. */
export async function requestUpdate(): Promise<boolean> {
  const { requestFile } = cfg();
  if (!requestFile) return false;
  await writeFile(requestFile, JSON.stringify({ requestedAt: new Date().toISOString() }));
  return true;
}

export async function getUpdateStatus(): Promise<{ status: UpdateStatus | null; log: string }> {
  const { statusFile, logFile } = cfg();
  const status = statusFile
    ? await readFile(statusFile, "utf8").then((s) => JSON.parse(s) as UpdateStatus, () => null)
    : null;
  const log = logFile ? await readFile(logFile, "utf8").then((s) => s.split("\n").slice(-200).join("\n"), () => "") : "";
  return { status, log };
}

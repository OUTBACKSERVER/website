import { exec, spawn } from "child_process";
import { promisify } from "util";

const sh = promisify(exec);
const run = (cmd: string, timeout = 300_000) =>
  sh(cmd, { cwd: process.cwd(), timeout, maxBuffer: 16 * 1024 * 1024, windowsHide: true });

export type UpdateStatus = {
  ok: boolean;
  isGitRepo: boolean;
  current: string;
  latest: string;
  behind: number;
  latestSubject: string;
  error?: string;
};

async function git(...args: string[]) {
  const { stdout } = await run(`git ${args.join(" ")}`, 60_000);
  return stdout.trim();
}

/** Fetch origin and report how far behind HEAD is. */
export async function checkForUpdates(): Promise<UpdateStatus> {
  const base: UpdateStatus = { ok: false, isGitRepo: false, current: "", latest: "", behind: 0, latestSubject: "" };
  try {
    await git("rev-parse", "--is-inside-work-tree");
  } catch {
    return { ...base, error: "This app isn't a git checkout — push it with sync-github.bat first." };
  }
  base.isGitRepo = true;
  try {
    const current = await git("rev-parse", "--short", "HEAD");
    const branch = await git("rev-parse", "--abbrev-ref", "HEAD").catch(() => "main");
    await git("fetch", "origin", branch, "--quiet").catch(() => git("fetch", "origin", "--quiet"));

    // Commits HEAD is behind on the remote branch.
    let behind = 0;
    let latestSubject = "";
    try {
      behind = parseInt(await git("rev-list", "--count", `HEAD..origin/${branch}`), 10) || 0;
      latestSubject = await git("log", "-1", "--format=%s", `origin/${branch}`);
    } catch {
      // No remote branch yet — nothing to compare.
    }
    const latest = await git("rev-parse", "--short", `origin/${branch}`).catch(() => current);
    return { ...base, ok: true, current, latest, behind, latestSubject };
  } catch (e) {
    return { ...base, error: e instanceof Error ? e.message : "git check failed" };
  }
}

/** Pull latest, install deps, rebuild. Returns log output for display. */
export async function applyUpdate(): Promise<{ ok: boolean; log: string; error?: string }> {
  const logs: string[] = [];
  const step = async (label: string, cmd: string, timeout = 600_000) => {
    logs.push(`\n$ ${cmd}`);
    try {
      const { stdout, stderr } = await run(cmd, timeout);
      logs.push((stdout + stderr).slice(-4000));
    } catch (e) {
      const err = e as { stdout?: string; stderr?: string; message?: string };
      logs.push(((err.stdout ?? "") + (err.stderr ?? "") + (err.message ?? "")).slice(-4000));
      throw new Error(`${label} failed:\n${logs.slice(-2).join("\n")}`);
    }
  };

  try {
    await step("git pull", "git pull --ff-only");
    await step("npm install", "npm install", 600_000);
    await step("prisma generate", "npx prisma generate", 120_000).catch(() => logs.push("(no prisma schema — skipped)"));
    await step("build", "npm run build", 900_000);
    return { ok: true, log: logs.join("\n") };
  } catch (e) {
    return { ok: false, log: logs.join("\n"), error: e instanceof Error ? e.message : "update failed" };
  }
}

/** Kill this process after a short delay so the start script loop restarts it. */
export function scheduleRestart(delayMs = 3000) {
  const pid = process.pid;
  if (process.platform === "win32") {
    spawn("cmd", ["/c", `timeout /t ${Math.ceil(delayMs / 1000)} /nobreak >nul & taskkill /PID ${pid} /F`], {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    }).unref();
  } else {
    spawn("sh", ["-c", `sleep ${Math.ceil(delayMs / 1000)}; kill -9 ${pid}`], { detached: true, stdio: "ignore" }).unref();
  }
}

"use server";

import { requireAdmin } from "@/lib/auth";
import { applyUpdate, checkForUpdates, scheduleRestart, type UpdateStatus } from "@/lib/updates";

export async function checkUpdates(): Promise<UpdateStatus> {
  await requireAdmin();
  return checkForUpdates();
}

export async function installUpdate(): Promise<{ ok: boolean; log: string; error?: string; restarting?: boolean }> {
  await requireAdmin();
  const res = await applyUpdate();
  if (res.ok) {
    // Give the response a moment to flush, then exit — start.bat loops and
    // brings the server back up on the new build.
    scheduleRestart(3000);
    return { ...res, restarting: true };
  }
  return res;
}

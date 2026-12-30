"use client";

import { useState, useTransition } from "react";
import { checkUpdates, installUpdate } from "@/lib/actions/updates";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Status = {
  ok: boolean;
  isGitRepo: boolean;
  current: string;
  latest: string;
  behind: number;
  latestSubject: string;
  error?: string;
} | null;

export function UpdateCard() {
  const [status, setStatus] = useState<Status>(null);
  const [log, setLog] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const check = () =>
    start(async () => {
      setMsg(null);
      setLog(null);
      const s = await checkUpdates();
      setStatus(s);
      if (!s.ok) setMsg(s.error ?? "Check failed.");
    });

  const apply = () =>
    start(async () => {
      setMsg(null);
      const r = await installUpdate();
      setLog(r.log.slice(-3000));
      if (r.restarting) {
        setMsg("Update installed — restarting now. The site will be back in a few seconds on the new version.");
      } else {
        setMsg(r.error ?? "Update failed — see log below.");
      }
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Updates</CardTitle>
        <CardDescription>
          Pull the latest version from GitHub, install dependencies and rebuild — then auto-restart.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={check}
            disabled={pending}
            className="rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-muted disabled:opacity-50"
          >
            {pending ? "Working…" : "Check for updates"}
          </button>
          {status?.ok && status.behind > 0 && (
            <button
              type="button"
              onClick={apply}
              disabled={pending}
              className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              Update & restart
            </button>
          )}
        </div>

        {status?.ok && (
          <p className="text-sm text-muted-foreground">
            {status.behind > 0 ? (
              <>
                <span className="font-medium text-amber-600 dark:text-amber-400">{status.behind} update{status.behind === 1 ? "" : "s"} available</span>
                {" — "}{status.latestSubject} ({status.current} → {status.latest})
              </>
            ) : (
              <>You're on the latest version ({status.current}).</>
            )}
          </p>
        )}
        {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
        {log && (
          <pre className="max-h-56 overflow-auto rounded-lg border bg-muted/40 p-3 text-[11px] leading-relaxed">{log}</pre>
        )}
      </CardContent>
    </Card>
  );
}

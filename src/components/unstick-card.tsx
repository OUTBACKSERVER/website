"use client";

import { useState, useTransition } from "react";
import { unstickItems, type UnstickScope } from "@/lib/actions/settings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const ACTIONS: { scope: UnstickScope; label: string; hint: string }[] = [
  { scope: "games", label: "Reactivate games", hint: "Sets every inactive game back to active so it shows in the shop." },
  { scope: "products", label: "Reactivate plans", hint: "Sets every inactive product/plan (VPS, dedicated, game plans) back to active." },
  { scope: "orders", label: "Retry stuck orders", hint: "Sends orders stuck in PROVISIONING or FAILED back to PAID so the worker tries again." },
];

export function UnstickCard() {
  const [pending, start] = useTransition();
  const [results, setResults] = useState<Partial<Record<UnstickScope, number>>>({});

  const run = (scope: UnstickScope) =>
    start(async () => {
      const r = await unstickItems(scope);
      setResults((prev) => ({ ...prev, [scope]: r.count }));
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Unstick items</CardTitle>
        <CardDescription>Emergency tools to recover things that got stuck or deactivated.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {ACTIONS.map((a) => (
          <div key={a.scope} className="flex items-center justify-between gap-4 rounded-lg border p-3">
            <div>
              <p className="text-sm font-medium">{a.label}</p>
              <p className="text-xs text-muted-foreground">{a.hint}</p>
              {results[a.scope] !== undefined && (
                <p className="mt-1 text-xs font-medium text-primary">{results[a.scope] === 0 ? "Nothing to fix." : `Updated ${results[a.scope]} item${results[a.scope] === 1 ? "" : "s"}.`}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => run(a.scope)}
              disabled={pending}
              className="shrink-0 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-50"
            >
              {pending ? "Working…" : "Run"}
            </button>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

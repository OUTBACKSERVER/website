"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { setDevMode } from "@/lib/actions/settings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function DevModeCard({ enabled }: { enabled: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();

  const toggle = () =>
    start(async () => {
      await setDevMode(!enabled);
      router.refresh();
    });

  return (
    <Card className={enabled ? "border-destructive/50" : undefined}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          Dev mode
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            onClick={toggle}
            disabled={pending}
            className={`relative h-6 w-11 rounded-full transition-colors ${enabled ? "bg-destructive" : "bg-muted"}`}
          >
            <span className={`absolute top-0.5 size-5 rounded-full bg-white transition-transform ${enabled ? "translate-x-[22px]" : "translate-x-0.5"}`} />
          </button>
        </CardTitle>
        <CardDescription>
          {enabled
            ? "ON — every checkout is free and credits show as unlimited. Test mode only!"
            : "OFF — normal paid checkout."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
          <li>All orders (game, VPS, dedicated) are marked paid instantly — no Stripe, no credits deducted</li>
          <li>Subscriptions activate immediately</li>
          <li>Dashboard shows unlimited credits</li>
        </ul>
        {enabled && <p className="mt-3 text-sm font-medium text-destructive">Dev mode is active — do not use in production.</p>}
      </CardContent>
    </Card>
  );
}

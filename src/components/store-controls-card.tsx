"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { setCheckoutEnabled, setServerCreationEnabled } from "@/lib/actions/settings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function Toggle({
  label,
  description,
  enabled,
  onToggle,
  pending,
  warn,
}: {
  label: string;
  description: string;
  enabled: boolean;
  onToggle: () => void;
  pending: boolean;
  warn?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border p-4">
      <div>
        <p className="font-medium">{label}</p>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        {warn && enabled === false && <p className="mt-2 text-sm font-medium text-destructive">{warn}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        onClick={onToggle}
        disabled={pending}
        className={`relative mt-1 h-6 w-11 shrink-0 rounded-full transition-colors ${enabled ? "bg-primary" : "bg-muted"}`}
      >
        <span className={`absolute top-0.5 size-5 rounded-full bg-white transition-transform ${enabled ? "translate-x-[22px]" : "translate-x-0.5"}`} />
      </button>
    </div>
  );
}

export function StoreControlsCard({
  checkoutEnabled,
  serverCreationEnabled,
}: {
  checkoutEnabled: boolean;
  serverCreationEnabled: boolean;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>Store controls</CardTitle>
        <CardDescription>Turn parts of the platform off without taking anything down.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Toggle
          label="Checkout"
          description="When off, customers can't place new orders (game servers, VPS, dedicated, subscriptions). Existing servers and the panel keep working."
          enabled={checkoutEnabled}
          pending={pending}
          warn="Checkout is disabled — the store is not taking orders."
          onToggle={() =>
            start(async () => {
              await setCheckoutEnabled(!checkoutEnabled);
              router.refresh();
            })
          }
        />
        <Toggle
          label="Server creation"
          description="When off, no new servers can be created in the panel (admin manual creation included). Existing servers keep running."
          enabled={serverCreationEnabled}
          pending={pending}
          warn="Server creation is disabled — the panel can't create new servers."
          onToggle={() =>
            start(async () => {
              await setServerCreationEnabled(!serverCreationEnabled);
              router.refresh();
            })
          }
        />
      </CardContent>
    </Card>
  );
}

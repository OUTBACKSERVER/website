"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const PRESETS = [5, 10, 25, 50];

export function DonateForm({ siteName = "OutbackServers" }: { siteName?: string }) {
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const submit = () => {
    const dollars = Number(amount);
    if (!Number.isFinite(dollars) || dollars < 1) { setError("Enter an amount of at least $1."); return; }
    start(async () => {
      setError(null);
      const res = await fetch("/api/donate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountDollars: dollars, message }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error ?? "Donation failed."); return; }
      if (data.url) router.push(data.url);
    });
  };

  return (
    <Card className="mt-8">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg"><Heart className="size-5 text-primary" /> Make a donation</CardTitle>
        <CardDescription>Pay whatever you like — every bit helps keep {siteName} running.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <Button
              key={p}
              type="button"
              variant={Number(amount) === p ? "default" : "outline"}
              size="sm"
              onClick={() => setAmount(String(p))}
            >
              ${p}
            </Button>
          ))}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="amount">Amount (USD)</Label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
            <Input
              id="amount"
              type="number" min="1" max="10000" step="0.01" value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="5.00"
              className="pl-7"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="message">Message <span className="text-xs text-muted-foreground">(optional — shown with your donation)</span></Label>
          <Textarea
            id="message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder="e.g. Keep up the great work!"
          />
        </div>

        {error && <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

        <Button onClick={submit} disabled={pending || !amount} className="w-full">
          {pending ? "Processing…" : "Donate"}
        </Button>
        <p className="text-center text-xs text-muted-foreground">Secure checkout via Stripe. Donations are voluntary and non-refundable.</p>
      </CardContent>
    </Card>
  );
}

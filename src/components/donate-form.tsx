"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CHECKOUT_CURRENCIES, convertAudCents, formatMoney, type CheckoutCurrency } from "@/lib/currency";
import { inputClass } from "@/components/ui";

const PRESETS = [5, 10, 25, 50];

export function DonateForm({
  siteName = "OutbackServers",
  rates,
  paypalEnabled = false,
}: {
  siteName?: string;
  rates: Record<CheckoutCurrency, number>;
  paypalEnabled?: boolean;
}) {
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [ccy, setCcy] = useState<CheckoutCurrency>("aud");
  const [provider, setProvider] = useState<"stripe" | "paypal">("stripe");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const audCents = Math.round(Number(amount) * 100);
  const preview = Number.isFinite(audCents) && audCents >= 100
    ? formatMoney(convertAudCents(audCents, ccy, rates), ccy)
    : null;

  const submit = () => {
    const dollars = Number(amount);
    if (!Number.isFinite(dollars) || dollars < 1) { setError("Enter an amount of at least A$1."); return; }
    start(async () => {
      setError(null);
      const res = await fetch("/api/donate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountDollars: dollars, message, currency: ccy, provider }),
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
              A${p}
            </Button>
          ))}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="amount">Amount (AUD)</Label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">A$</span>
            <Input
              id="amount"
              type="number" min="1" max="10000" step="0.01" value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="5.00"
              className="pl-8"
            />
          </div>
          {preview && ccy !== "aud" && (
            <p className="text-xs text-muted-foreground">≈ {preview} charged in {ccy.toUpperCase()}</p>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="donate-ccy">Currency</Label>
            <select id="donate-ccy" value={ccy} onChange={(e) => setCcy(e.target.value as CheckoutCurrency)} className={inputClass}>
              {CHECKOUT_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>{c.name} ({c.symbol})</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="donate-provider">Payment method</Label>
            <select id="donate-provider" value={provider} onChange={(e) => setProvider(e.target.value as "stripe" | "paypal")} className={inputClass}>
              <option value="stripe">Card / Stripe</option>
              {paypalEnabled && <option value="paypal">PayPal</option>}
            </select>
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
        <p className="text-center text-xs text-muted-foreground">Secure checkout via Stripe or PayPal. Donations are voluntary and non-refundable.</p>
      </CardContent>
    </Card>
  );
}

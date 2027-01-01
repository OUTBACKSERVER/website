"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { computeTotals, periodLabel, EXTRA_PRICING, extrasMonthlyCents, ipExtraCents, emptyExtras, type BillingPeriod, type PlanExtras, type ExtraPricing, type ExtraLimits } from "@/lib/order";
import { inputClass, btnPrimary } from "@/components/ui";
import { CHECKOUT_CURRENCIES, convertAudCents, formatMoney, type CheckoutCurrency } from "@/lib/currency";

const fmtSize = (mb: number) => {
  const gb = mb / 1024;
  return gb >= 1024 ? `${(gb / 1024).toFixed(gb % 1024 ? 1 : 0)} TB` : `${gb.toFixed(gb % 1 ? 1 : 0)} GB`;
};

type Period = { key: BillingPeriod; label: string; months: number; discountPct: number };

export function PlanOrderWizard({ productId, planName, planType, priceCents, memoryMb, cpuPercent, diskMb, regions, oses, periods, pricing, limits, rates, paypalEnabled }: {
  productId: string;
  planName: string;
  planType: string;
  priceCents: number;
  memoryMb: number;
  cpuPercent: number;
  diskMb: number;
  regions: { value: string; label: string }[];
  oses: string[];
  periods: Period[];
  pricing: ExtraPricing;
  limits: ExtraLimits;
  rates: Record<CheckoutCurrency, number>;
  paypalEnabled: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [os, setOs] = useState(oses[0] ?? "");
  const [ips, setIps] = useState(1);
  const [region, setRegion] = useState("");
  const [extras, setExtras] = useState<PlanExtras>(emptyExtras());
  const [period, setPeriod] = useState<BillingPeriod>("month");
  const [promo, setPromo] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discount: number } | null>(null);
  const [promoMsg, setPromoMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [promoPending, startPromo] = useTransition();
  const [ccy, setCcy] = useState<CheckoutCurrency>("aud");
  const [provider, setProvider] = useState<"stripe" | "paypal">("stripe");

  const steps = ["Server name", "Operating system", "IP addresses", "Region", "Add-ons", "Billing period", "Review"];
  const extrasMonthly = extrasMonthlyCents(extras, pricing, limits);
  const ipMonthly = ipExtraCents(ips, pricing);
  const monthlyCents = priceCents + ipMonthly + extrasMonthly;
  const per = periods.find((p) => p.key === period) ?? periods[0];
  const totals = computeTotals(monthlyCents, period, per?.discountPct ?? 0);
  const promoDiscount = appliedPromo?.discount ?? 0;
  const grandTotal = Math.max(0, totals.totalCents - promoDiscount);
  const money = (c: number) => formatMoney(convertAudCents(c, ccy, rates), ccy);

  const applyPromo = () =>
    startPromo(async () => {
      setPromoMsg(null);
      const res = await fetch("/api/promo/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: promo, productId, amountCents: totals.subtotalCents }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setAppliedPromo(null); setPromoMsg(data.error ?? "Invalid promo code."); return; }
      setAppliedPromo({ code: data.code, discount: data.discountCents });
      setPromoMsg(`Promo ${data.code} applied — saves ${money(data.discountCents)}.`);
    });

  const canNext = useMemo(() => {
    switch (step) {
      case 0: return name.trim().length >= 3 && name.trim().length <= 64 && /^[\w .\-()[\]]+$/.test(name.trim());
      case 1: return Boolean(os);
      case 2: return true;
      case 3: return true;
      case 4: return true;
      case 5: return true;
      default: return true;
    }
  }, [step, name, os]);

  const checkout = () =>
    start(async () => {
      setError(null);
      const res = await fetch("/api/plan-order/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, name: name.trim(), os, ips, region, extras, period, promo: appliedPromo?.code, currency: ccy, provider }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error ?? "Checkout failed."); return; }
      if (data.url) router.push(data.url);
    });

  const osLabel = os;
  const regionLabel = regions.find((r) => r.value === region)?.label ?? (region ? region : "Any available");
  const extraParts = ([
    ["ramGb", "GB extra RAM"],
    ["storageGb", "GB extra storage"],
    ["bandwidthGbps", "Gbit extra bandwidth"],
  ] as const)
    .map(([k, label]) => (extras[k] > 0 ? `+${extras[k]} ${label}` : null))
    .filter(Boolean);
  const extrasLabel = extraParts.length ? extraParts.join(", ") : "None";

  return (
    <div className="mt-8">
      {/* Progress */}
      <div className="mb-6 flex items-center gap-2">
        {steps.map((s, i) => (
          <div key={s} className="flex flex-1 flex-col gap-1">
            <div className={`h-1.5 rounded-full ${i <= step ? "bg-accent" : "bg-border"}`} />
            <span className={`text-[10px] ${i === step ? "font-medium text-foreground" : "text-muted"}`}>{s}</span>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-border bg-card p-6">
        {step === 0 && (
          <div>
            <h2 className="text-lg font-semibold">What would you like to name your server?</h2>
            <p className="mt-1 text-sm text-muted">Shown in your panel and used for the hostname.</p>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. my-game-box" maxLength={64} className={`${inputClass} mt-4`} autoFocus />
            {name.trim() && !canNext && <p className="mt-2 text-xs text-red-500">3–64 chars: letters, numbers, spaces, . - _ ( ) [ ] only.</p>}
          </div>
        )}

        {step === 1 && (
          <div>
            <h2 className="text-lg font-semibold">Which operating system?</h2>
            <p className="mt-1 text-sm text-muted">You can change this later from the panel console.</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {oses.map((o) => (
                <button key={o} onClick={() => setOs(o)} className={`rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${os === o ? "border-accent bg-accent/10 text-accent" : "border-border hover:border-accent/40"}`}>
                  {o}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="text-lg font-semibold">How many IP addresses do you need?</h2>
            <p className="mt-1 text-sm text-muted">First IP included — extra IPs are {money(pricing.ipCents)}/mo each{limits.maxIps > 0 ? ` (max ${limits.maxIps})` : ""}.</p>
            <div className="mt-6">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-muted">IPv4 addresses</span>
                <span className="text-2xl font-bold text-accent">{ips}</span>
              </div>
              {limits.maxIps > 0 ? (
                <>
                  <input
                    type="range" min={1} max={limits.maxIps} step={1} value={ips}
                    onChange={(e) => setIps(Number(e.target.value))}
                    className="mt-3 w-full accent-primary"
                  />
                  <div className="mt-1 flex justify-between text-[10px] text-muted"><span>1</span><span>{limits.maxIps}</span></div>
                </>
              ) : (
                <input
                  type="number" min={1} max={4096} value={ips}
                  onChange={(e) => setIps(Math.max(1, Math.min(4096, Math.floor(Number(e.target.value) || 1))))}
                  className={`${inputClass} mt-3 w-32`}
                />
              )}
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 className="text-lg font-semibold">Where should it be hosted?</h2>
            <p className="mt-1 text-sm text-muted">{planType === "dedicated" ? "Dedicated" : "VPS"} locations with capacity right now.</p>
            {regions.length === 0 ? (
              <p className="mt-4 rounded-lg border border-border bg-background p-4 text-sm text-muted">No locations configured yet — we'll assign the best available node.</p>
            ) : (
              <div className="mt-4 space-y-2">
                <button onClick={() => setRegion("")} className={`w-full rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${region === "" ? "border-accent bg-accent/10 text-accent" : "border-border hover:border-accent/40"}`}>
                  Any available location
                </button>
                {regions.map((r) => (
                  <button key={r.value} onClick={() => setRegion(r.value)} className={`w-full rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${region === r.value ? "border-accent bg-accent/10 text-accent" : "border-border hover:border-accent/40"}`}>
                    {r.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {step === 4 && (
          <div>
            <h2 className="text-lg font-semibold">Add more resources</h2>
            <p className="mt-1 text-sm text-muted">Slide to add extra resources — billed monthly on top of the plan. Leave at 0 for none.</p>
            <div className="mt-5 space-y-6">
              {([
                { key: "ramGb" as const, label: EXTRA_PRICING.ramGb.label, unit: EXTRA_PRICING.ramGb.unit, step: 4, limit: limits.maxRamGb },
                { key: "storageGb" as const, label: EXTRA_PRICING.storageGb.label, unit: EXTRA_PRICING.storageGb.unit, step: 50, hint: "250 GB – 1 TB", limit: limits.maxStorageGb },
                { key: "bandwidthGbps" as const, label: EXTRA_PRICING.bandwidthGbps.label, unit: EXTRA_PRICING.bandwidthGbps.unit, step: 1, limit: limits.maxBandwidthGbps },
              ]).map((s) => {
                const val = extras[s.key];
                const unitCents = s.key === "ramGb" ? pricing.ramGbCents : s.key === "storageGb" ? pricing.storageGbCents : pricing.bandwidthGbpsCents;
                return (
                  <div key={s.key}>
                    <div className="flex items-baseline justify-between">
                      <span className="text-sm font-medium">{s.label}{s.hint ? <span className="ml-1 text-xs text-muted">({s.hint})</span> : null}</span>
                      <span className="text-sm">
                        <span className="font-bold text-accent">{val > 0 ? `+${val} ${s.unit}` : "None"}</span>
                        {val > 0 && <span className="ml-2 text-muted">+{money(val * unitCents)}/mo</span>}
                      </span>
                    </div>
                    {s.limit > 0 ? (
                      <>
                        <input
                          type="range" min={0} max={s.limit} step={s.step} value={val}
                          onChange={(e) => setExtras((prev) => ({ ...prev, [s.key]: Number(e.target.value) }))}
                          className="mt-2 w-full accent-primary"
                        />
                        <div className="mt-0.5 flex justify-between text-[10px] text-muted"><span>0 {s.unit}</span><span>{s.limit} {s.unit}</span></div>
                      </>
                    ) : (
                      <input
                        type="number" min={0} step={s.step} value={val}
                        onChange={(e) => setExtras((prev) => ({ ...prev, [s.key]: Math.max(0, Math.floor(Number(e.target.value) || 0)) }))}
                        className={`${inputClass} mt-2 w-32`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {step === 5 && (
          <div>
            <h2 className="text-lg font-semibold">Choose your billing period</h2>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {periods.map((p) => (
                <button key={p.key} onClick={() => setPeriod(p.key)} className={`rounded-xl border px-4 py-3 text-left transition ${period === p.key ? "border-accent bg-accent/10" : "border-border hover:border-accent/40"}`}>
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{p.label}</span>
                    {p.discountPct > 0 && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">-{p.discountPct}%</span>}
                  </div>
                  <div className="mt-1 text-sm text-muted">{money(monthlyCents * p.months)} total{p.discountPct > 0 ? ` · save ${money(Math.round(monthlyCents * p.months * p.discountPct / 100))}` : ""}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 6 && (
          <div>
            <h2 className="text-lg font-semibold">Review your order</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Plan</dt><dd className="font-medium">{planName} — {planType === "dedicated" ? "Dedicated" : "VPS"}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Server name</dt><dd className="font-medium">{name}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">OS</dt><dd className="font-medium">{osLabel}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">IP addresses</dt><dd className="font-medium">{ips}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Region</dt><dd className="font-medium">{regionLabel}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Add-ons</dt><dd className="font-medium">{extrasLabel}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Specs</dt><dd className="font-medium">{fmtSize(memoryMb)} RAM · {cpuPercent}% CPU · {fmtSize(diskMb)} disk</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Billing</dt><dd className="font-medium">{per?.label} ({money(monthlyCents)}/mo)</dd></div>
              <div className="flex justify-between border-t border-border pt-2"><dt className="text-muted">Subtotal</dt><dd>{money(totals.subtotalCents)}</dd></div>
              {totals.discountCents > 0 && <div className="flex justify-between text-emerald-600 dark:text-emerald-400"><dt>Discount ({per?.discountPct}%)</dt><dd>−{money(totals.discountCents)}</dd></div>}
              {appliedPromo && <div className="flex justify-between text-emerald-600 dark:text-emerald-400"><dt>Promo {appliedPromo.code}</dt><dd>−{money(appliedPromo.discount)}</dd></div>}
              <div className="flex justify-between text-lg font-bold"><dt>Total</dt><dd>{money(grandTotal)}</dd></div>
            </dl>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-muted">Currency</label>
                <select value={ccy} onChange={(e) => setCcy(e.target.value as CheckoutCurrency)} className={`${inputClass} mt-1`}>
                  {CHECKOUT_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>{c.name} ({c.symbol})</option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-muted">You pay the same amount, converted at checkout.</p>
              </div>
              <div>
                <label className="text-xs font-medium text-muted">Payment method</label>
                <select value={provider} onChange={(e) => setProvider(e.target.value as "stripe" | "paypal")} className={`${inputClass} mt-1`}>
                  <option value="stripe">Card / Stripe</option>
                  {paypalEnabled && <option value="paypal">PayPal</option>}
                </select>
                {provider === "stripe" && (
                  <p className="mt-1 text-[11px] text-muted">Card, Link, Cash App Pay, Amazon Pay, Klarna &amp; more via Stripe.</p>
                )}
              </div>
            </div>

            <div className="mt-4">
              <label className="text-xs font-medium text-muted">Promo code</label>
              <div className="mt-1 flex gap-2">
                <input
                  value={promo}
                  onChange={(e) => { setPromo(e.target.value.toUpperCase()); setAppliedPromo(null); setPromoMsg(null); }}
                  placeholder="Enter code"
                  className={`${inputClass} flex-1 uppercase`}
                  maxLength={40}
                />
                <button type="button" onClick={applyPromo} disabled={promoPending || !promo.trim()} className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-40">
                  {promoPending ? "…" : "Apply"}
                </button>
              </div>
              {promoMsg && <p className={`mt-1.5 text-xs ${appliedPromo ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>{promoMsg}</p>}
            </div>
            {error && <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
            <p className="mt-3 text-xs text-muted">Credits are applied automatically at checkout if your balance covers the full amount.</p>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <button onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0 || pending} className="inline-flex items-center gap-1 rounded-lg border border-border px-4 py-2 text-sm font-medium disabled:opacity-40">
          <ChevronLeft className="h-4 w-4" /> Back
        </button>
        {step < steps.length - 1 ? (
          <button onClick={() => canNext && setStep((s) => s + 1)} disabled={!canNext} className={`${btnPrimary} inline-flex items-center gap-1`}>
            Next <ChevronRight className="h-4 w-4" />
          </button>
        ) : (
          <button onClick={checkout} disabled={pending} className={btnPrimary}>
            {pending ? "Processing…" : `Pay ${money(grandTotal)}`}
          </button>
        )}
      </div>
    </div>
  );
}

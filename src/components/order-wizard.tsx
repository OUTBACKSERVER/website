"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Cpu, HardDrive, MemoryStick, MapPin, CreditCard } from "lucide-react";
import { inputClass, btnPrimary } from "@/components/ui";
import {
  computeTotals,
  validateAnswer,
  visibleOptions,
  visibleSteps,
  type ConfigStep,
} from "@/lib/order";
import {
  CHECKOUT_CURRENCIES,
  convertAudCents,
  formatMoney,
  type CheckoutCurrency,
} from "@/lib/currency";

type Plan = {
  id: string;
  productId: string;
  name: string;
  description: string;
  memoryMb: number;
  cpuPercent: number;
  diskMb: number;
  maxServers: number;
  monthlyCents: number;
  popular: boolean;
  type: string;
};

type NodeOpt = { id: string; name: string; region: string; location: string; online: boolean };
type Version = { id: string; label: string; edition: string };
type Period = { key: string; label: string; months: number; discountPct: number };

const BUILTIN = ["type", "plan", "location", "billing", "review"] as const;
type BuiltinStep = (typeof BUILTIN)[number];
type AnyStep = ConfigStep | { builtin: BuiltinStep };

export function OrderWizard({
  gameSlug,
  gameName,
  provisionable,
  steps,
  versions,
  plans,
  nodes,
  periods,
  rates,
  paypalEnabled,
}: {
  gameSlug: string;
  gameName: string;
  provisionable: boolean;
  steps: ConfigStep[];
  versions: Version[];
  plans: Plan[];
  nodes: NodeOpt[];
  periods: Period[];
  rates: Record<CheckoutCurrency, number>;
  paypalEnabled: boolean;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [serverType, setServerType] = useState(() => {
    if (plans.some((p) => p.type === "game")) return "game";
    if (plans.some((p) => p.type === "dedicated")) return "dedicated";
    return "vps";
  });
  const [planId, setPlanId] = useState("");
  const [nodeId, setNodeId] = useState("");
  const [period, setPeriod] = useState<string>("month");
  const [promo, setPromo] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discount: number } | null>(null);
  const [promoMsg, setPromoMsg] = useState<string | null>(null);
  const [promoPending, startPromo] = useTransition();
  const [index, setIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [ccy, setCcy] = useState<CheckoutCurrency>("aud");
  const [provider, setProvider] = useState<"stripe" | "paypal">("stripe");

  const fmt = (c: number) => formatMoney(convertAudCents(c, ccy, rates), ccy);

  const configSteps = useMemo(() => visibleSteps(steps, answers), [steps, answers]);
  const allSteps: AnyStep[] = useMemo(
    () => [...configSteps, ...BUILTIN.map((b) => ({ builtin: b }) as AnyStep)],
    [configSteps],
  );
  const safeIndex = Math.min(index, allSteps.length - 1);
  const current = allSteps[safeIndex];
  const builtin = "builtin" in current ? current.builtin : null;

  const filteredPlans = useMemo(() => plans.filter((p) => p.type === serverType), [plans, serverType]);
  const plan = filteredPlans.find((p) => p.id === planId);
  const periodCfg = periods.find((p) => p.key === period) ?? periods[0];
  const totals = plan ? computeTotals(plan.monthlyCents, period, periodCfg?.discountPct ?? 0) : null;
  const promoDiscount = appliedPromo?.discount ?? 0;
  const grandTotal = totals ? Math.max(0, totals.totalCents - promoDiscount) : null;

  function applyPromo() {
    if (!plan || !totals) return;
    startPromo(async () => {
      setPromoMsg(null);
      const res = await fetch("/api/promo/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: promo, productId: plan.productId, amountCents: totals.subtotalCents }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; code?: string; discountCents?: number; error?: string };
      if (!res.ok) { setAppliedPromo(null); setPromoMsg(data.error ?? "Invalid promo code."); return; }
      setAppliedPromo({ code: data.code ?? promo.toUpperCase(), discount: data.discountCents ?? 0 });
      setPromoMsg(`Promo ${data.code} applied — saves ${fmt(data.discountCents ?? 0)}.`);
    });
  }

  const regions = useMemo(() => {
    const map = new Map<string, NodeOpt[]>();
    for (const n of nodes) {
      const list = map.get(n.region) ?? [];
      list.push(n);
      map.set(n.region, list);
    }
    return [...map.entries()];
  }, [nodes]);

  function setAnswer(key: string, value: string) {
    setAnswers((a) => {
      const next = { ...a, [key]: value };
      // Clear downstream answers that depended on this step
      for (const s of steps) {
        const dep = s.dependsOn as { stepKey?: string; equals?: string };
        if (dep?.stepKey === key && next[key] !== dep.equals) delete next[s.key];
      }
      for (const s of steps) {
        for (const o of (s.options as { value: string; when?: { stepKey: string; equals: string } }[]) ?? []) {
          if (o.when?.stepKey === key && next[key] !== o.when.equals) delete next[s.key];
        }
      }
      return next;
    });
  }

  function stepError(): string | null {
    if ("builtin" in current) {
      if (current.builtin === "plan" && !planId) return "Choose a plan to continue.";
      if (current.builtin === "location" && !nodeId) return "Choose a location to continue.";
      if (current.builtin === "billing" && !period) return "Choose a billing period.";
      return null;
    }
    const value = answers[current.key] ?? "";
    const err = validateAnswer(current, value);
    if (err) return err;
    if ((current.type === "select" || current.type === "version") && current.required && !value) {
      return "Please select an option.";
    }
    if (current.type === "select") {
      const opts = visibleOptions(current, answers);
      if (value && !opts.some((o) => o.value === value)) return "That option isn't available for your selections.";
    }
    if (current.type === "version") {
      const opts = versionOptions(current);
      if (value && !opts.includes(value)) return "That version isn't available.";
    }
    return null;
  }

  function versionOptions(step: ConfigStep): string[] {
    const edition = answers.edition ?? "";
    const filtered = versions.filter((v) => !edition || v.edition === "" || v.edition === edition);
    return filtered.map((v) => v.label);
  }

  function changeType(t: string) {
    setServerType(t);
    setPlanId("");
    setError(null);
  }

  function next() {
    const err = stepError();
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setIndex((i) => Math.min(i + 1, allSteps.length - 1));
  }

  async function submit() {
    if (!plan || !nodeId) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/order/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameSlug,
          answers,
          gamePlanId: plan.id,
          nodeId,
          period,
          promo: appliedPromo?.code,
          currency: ccy,
          provider,
        }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error ?? "Checkout failed — please try again.");
        setSubmitting(false);
        return;
      }
      router.push(data.url);
    } catch {
      setError("Network error — please try again.");
      setSubmitting(false);
    }
  }

  const progress = ((safeIndex + 1) / allSteps.length) * 100;

  return (
    <div className="mt-8">
      {/* Progress */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
        <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${progress}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted">Step {safeIndex + 1} of {allSteps.length}</p>

      <div className="mt-6 rounded-2xl border border-border bg-card p-6">
        {"builtin" in current ? (
          <BuiltinStepView
            step={builtin!}
            gameName={gameName}
            answers={answers}
            steps={steps}
            versions={versions}
            plans={filteredPlans}
            allPlans={plans}
            serverType={serverType}
            setServerType={changeType}
            nodes={nodes}
            regions={regions}
            periods={periods}
            planId={planId}
            setPlanId={setPlanId}
            nodeId={nodeId}
            setNodeId={setNodeId}
            period={period}
            setPeriod={setPeriod}
            totals={totals}
            grandTotal={grandTotal}
            money={fmt}
            ccy={ccy}
            setCcy={setCcy}
            provider={provider}
            setProvider={setProvider}
            paypalEnabled={paypalEnabled}
            promo={promo}
            setPromo={(v) => { setPromo(v.toUpperCase()); setAppliedPromo(null); setPromoMsg(null); }}
            appliedPromo={appliedPromo}
            promoMsg={promoMsg}
            promoPending={promoPending}
            applyPromo={applyPromo}
            provisionable={provisionable}
          />
        ) : (
          <ConfigStepView step={current} answers={answers} setAnswer={setAnswer} versions={versions} versionOptions={versionOptions} />
        )}

        {error && <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">{error}</div>}

        <div className="mt-6 flex items-center justify-between">
          <button
            onClick={() => { setError(null); setIndex((i) => Math.max(i - 1, 0)); }}
            disabled={safeIndex === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-border px-4 py-2 text-sm disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> Back
          </button>
          {builtin === "review" ? (
            <button onClick={submit} disabled={submitting || !provisionable} className={btnPrimary}>
              {submitting ? "Processing…" : "Complete order"}
            </button>
          ) : (
            <button onClick={next} className={btnPrimary}>
              Next <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>
        {!provisionable && builtin === "review" && (
          <p className="mt-3 text-xs text-amber-600 dark:text-amber-400">
            This game has no provisioning template assigned yet — an admin needs to link one before orders can be fulfilled.
          </p>
        )}
      </div>
    </div>
  );
}

function ConfigStepView({
  step,
  answers,
  setAnswer,
  versions,
  versionOptions,
}: {
  step: ConfigStep;
  answers: Record<string, string>;
  setAnswer: (k: string, v: string) => void;
  versions: Version[];
  versionOptions: (s: ConfigStep) => string[];
}) {
  const value = answers[step.key] ?? "";
  return (
    <div>
      <h2 className="text-lg font-semibold">{step.title}</h2>
      {step.helpText && <p className="mt-1 text-sm text-muted">{step.helpText}</p>}
      <div className="mt-4">
        {step.type === "text" ? (
          <input
            value={value}
            onChange={(e) => setAnswer(step.key, e.target.value)}
            className={inputClass}
            maxLength={step.validation?.maxLength ?? 200}
            placeholder={step.title}
            autoFocus
          />
        ) : step.type === "version" ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {versionOptions(step).map((v) => (
              <button
                key={v}
                onClick={() => setAnswer(step.key, v)}
                className={`rounded-xl border px-4 py-3 text-left text-sm transition ${value === v ? "border-accent bg-accent/10" : "border-border hover:border-accent/50"}`}
              >
                {v}
              </button>
            ))}
            {versionOptions(step).length === 0 && <p className="text-sm text-muted">No versions available — ask an admin to add some.</p>}
          </div>
        ) : (
          <div className="grid gap-2">
            {visibleOptions(step, answers).map((o) => (
              <button
                key={o.value}
                onClick={() => setAnswer(step.key, o.value)}
                className={`rounded-xl border px-4 py-3 text-left transition ${value === o.value ? "border-accent bg-accent/10" : "border-border hover:border-accent/50"}`}
              >
                <div className="text-sm font-medium">{o.label}</div>
                {o.description && <div className="mt-0.5 text-xs text-muted">{o.description}</div>}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function BuiltinStepView(props: {
  step: BuiltinStep;
  gameName: string;
  answers: Record<string, string>;
  steps: ConfigStep[];
  versions: Version[];
  plans: Plan[];
  allPlans: Plan[];
  serverType: string;
  setServerType: (v: string) => void;
  nodes: NodeOpt[];
  regions: [string, NodeOpt[]][];
  periods: Period[];
  planId: string;
  setPlanId: (v: string) => void;
  nodeId: string;
  setNodeId: (v: string) => void;
  period: string;
  setPeriod: (v: string) => void;
  totals: { months: number; subtotalCents: number; discountCents: number; totalCents: number } | null;
  grandTotal: number | null;
  money: (c: number) => string;
  ccy: CheckoutCurrency;
  setCcy: (v: CheckoutCurrency) => void;
  provider: "stripe" | "paypal";
  setProvider: (v: "stripe" | "paypal") => void;
  paypalEnabled: boolean;
  promo: string;
  setPromo: (v: string) => void;
  appliedPromo: { code: string; discount: number } | null;
  promoMsg: string | null;
  promoPending: boolean;
  applyPromo: () => void;
  provisionable: boolean;
}) {
  const { step, money } = props;
  if (step === "type") {
    const types = [
      { key: "game", label: "Game plans", desc: "Game-optimised servers — auto-provisioned with your chosen game version and software." },
      { key: "dedicated", label: "Dedicated Servers", desc: "Your own allocated resources — provisioned automatically on our nodes." },
      { key: "vps", label: "VPS", desc: "Virtual private server — shared node resources, set up by our team after ordering." },
    ];
    return (
      <div>
        <h2 className="text-lg font-semibold">What kind of server do you need?</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {types.map((t) => {
            const count = props.allPlans.filter((p) => p.type === t.key).length;
            const disabled = count === 0;
            return (
              <button
                key={t.key}
                onClick={() => !disabled && props.setServerType(t.key)}
                disabled={disabled}
                className={`rounded-xl border p-5 text-left transition disabled:opacity-40 ${props.serverType === t.key ? "border-accent bg-accent/10" : "border-border hover:border-accent/50"}`}
              >
                <div className="font-semibold">{t.label}</div>
                <p className="mt-1 text-xs text-muted">{t.desc}</p>
                <p className="mt-2 text-xs font-medium text-muted">{count} plan{count === 1 ? "" : "s"} available</p>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (step === "plan") {
    return (
      <div>
        <h2 className="text-lg font-semibold">Choose your {props.serverType === "dedicated" ? "dedicated" : props.serverType === "game" ? "game" : "VPS"} plan</h2>
        <p className="mt-1 text-sm text-muted">Plans for {props.gameName} — billed per month, discounts apply on longer terms.</p>
        {props.plans.length === 0 ? (
          <p className="mt-4 rounded-xl border border-border bg-background/50 p-4 text-sm text-muted">
            No {props.serverType === "dedicated" ? "dedicated" : props.serverType === "game" ? "game" : "VPS"} plans for this game yet — go back and pick another server type, or ask an admin to assign plans.
          </p>
        ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {props.plans.map((p) => (
            <button
              key={p.id}
              onClick={() => props.setPlanId(p.id)}
              className={`relative rounded-xl border p-4 text-left transition ${props.planId === p.id ? "border-accent bg-accent/10" : "border-border hover:border-accent/50"}`}
            >
              {p.popular && (
                <span className="absolute -top-2 right-3 rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">Popular</span>
              )}
              <div className="font-semibold">{p.name}</div>
              <div className="mt-1 text-xl font-bold">{money(p.monthlyCents)}<span className="text-xs font-normal text-muted">/mo</span></div>
              <ul className="mt-2 space-y-1 text-xs text-muted">
                <li className="flex items-center gap-1.5"><MemoryStick className="h-3 w-3 text-accent" />{p.memoryMb >= 1024 ? `${p.memoryMb / 1024} GB` : `${p.memoryMb} MB`} RAM</li>
                <li className="flex items-center gap-1.5"><Cpu className="h-3 w-3 text-accent" />{p.cpuPercent}% CPU</li>
                <li className="flex items-center gap-1.5"><HardDrive className="h-3 w-3 text-accent" />{p.diskMb >= 1024 ? `${(p.diskMb / 1024).toFixed(0)} GB` : `${p.diskMb} MB`} disk</li>
              </ul>
            </button>
          ))}
        </div>
        )}
      </div>
    );
  }

  if (step === "location") {
    return (
      <div>
        <h2 className="text-lg font-semibold">Where would you like your server hosted?</h2>
        <div className="mt-4 space-y-4">
          {props.regions.map(([region, list]) => (
            <div key={region}>
              <h3 className="mb-2 text-sm font-medium text-muted">{region}</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {list.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => props.setNodeId(n.id)}
                    disabled={!n.online}
                    className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition disabled:opacity-50 ${props.nodeId === n.id ? "border-accent bg-accent/10" : "border-border hover:border-accent/50"}`}
                  >
                    <MapPin className="h-4 w-4 shrink-0 text-accent" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{n.name}{n.location ? ` — ${n.location}` : ""}</span>
                      <span className={`text-xs ${n.online ? "text-emerald-600 dark:text-emerald-400" : "text-muted"}`}>
                        {n.online ? "Online" : "Offline"}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
          {props.nodes.length === 0 && <p className="text-sm text-muted">No locations available right now.</p>}
        </div>
      </div>
    );
  }

  if (step === "billing") {
    return (
      <div>
        <h2 className="text-lg font-semibold">Choose your billing period</h2>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {props.periods.map((p) => {
            const plan = props.plans.find((pl) => pl.id === props.planId);
            const total = plan ? computeTotals(plan.monthlyCents, p.key, p.discountPct).totalCents : 0;
            return (
              <button
                key={p.key}
                onClick={() => props.setPeriod(p.key)}
                className={`rounded-xl border px-4 py-3 text-left transition ${props.period === p.key ? "border-accent bg-accent/10" : "border-border hover:border-accent/50"}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{p.label}</span>
                  {p.discountPct > 0 && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">-{p.discountPct}%</span>}
                </div>
                <div className="mt-1 text-sm text-muted">
                  {money(total)} total{p.months > 1 ? ` · ${money(Math.round(total / p.months))}/mo` : ""}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // review
  const plan = props.plans.find((p) => p.id === props.planId);
  const node = props.nodes.find((n) => n.id === props.nodeId);
  const rows: [string, string][] = [];
  for (const s of visibleStepsClient(props.steps, props.answers)) {
    const v = props.answers[s.key];
    if (v) rows.push([s.title, displayValue(s, v, props.versions, props.answers)]);
  }
  if (props.serverType) rows.push(["Server type", props.serverType === "dedicated" ? "Dedicated Servers" : props.serverType === "game" ? "Game plans" : "VPS"]);
  if (plan) {
    const ram = plan.memoryMb >= 1024 ? `${plan.memoryMb / 1024} GB` : `${plan.memoryMb} MB`;
    const disk = plan.diskMb >= 1024 ? `${(plan.diskMb / 1024).toFixed(0)} GB` : `${plan.diskMb} MB`;
    rows.push(["Plan", `${plan.name} — ${money(plan.monthlyCents)}/mo · ${ram} RAM · ${plan.cpuPercent}% CPU · ${disk} disk`]);
  }
  if (node) rows.push(["Location", `${node.name}${node.location ? ` (${node.location})` : ""}`]);
  const periodCfg = props.periods.find((p) => p.key === props.period);
  if (periodCfg) rows.push(["Billing", `${periodCfg.label}${periodCfg.discountPct ? ` (-${periodCfg.discountPct}%)` : ""}`]);

  return (
    <div>
      <h2 className="flex items-center gap-2 text-lg font-semibold"><CreditCard className="h-5 w-5 text-accent" /> Review your order</h2>
      <dl className="mt-4 divide-y divide-border rounded-xl border border-border">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between px-4 py-2.5 text-sm">
            <dt className="text-muted">{k}</dt>
            <dd className="font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      {props.totals && (
        <div className="mt-4 space-y-1 rounded-xl border border-border bg-background/50 px-4 py-3 text-sm">
          <div className="flex justify-between text-muted"><span>Subtotal ({props.totals.months} mo)</span><span>{money(props.totals.subtotalCents)}</span></div>
          {props.totals.discountCents > 0 && (
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400"><span>Discount</span><span>-{money(props.totals.discountCents)}</span></div>
          )}
          {props.appliedPromo && (
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400"><span>Promo {props.appliedPromo.code}</span><span>-{money(props.appliedPromo.discount)}</span></div>
          )}
          <div className="flex justify-between border-t border-border pt-2 font-semibold"><span>Total due today</span><span>{money(props.grandTotal ?? props.totals.totalCents)}</span></div>
        </div>
      )}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="text-xs font-medium text-muted">Currency</label>
          <select
            value={props.ccy}
            onChange={(e) => props.setCcy(e.target.value as CheckoutCurrency)}
            className={`${inputClass} mt-1`}
          >
            {CHECKOUT_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>{c.name} ({c.symbol})</option>
            ))}
          </select>
          <p className="mt-1 text-[11px] text-muted">Prices shown in {props.ccy.toUpperCase()} — you pay the same amount, converted at checkout.</p>
        </div>
        <div>
          <label className="text-xs font-medium text-muted">Payment method</label>
          <select
            value={props.provider}
            onChange={(e) => props.setProvider(e.target.value as "stripe" | "paypal")}
            className={`${inputClass} mt-1`}
          >
            <option value="stripe">Card / Stripe{props.paypalEnabled ? "" : " (PayPal unavailable)"}</option>
            {props.paypalEnabled && <option value="paypal">PayPal</option>}
          </select>
          {props.provider === "stripe" && (
            <p className="mt-1 text-[11px] text-muted">Card, Link, Cash App Pay, Amazon Pay, Klarna &amp; more via Stripe.</p>
          )}
        </div>
      </div>
      {plan && (
        <div className="mt-3">
          <label className="text-xs font-medium text-muted">Promo code</label>
          <div className="mt-1 flex gap-2">
            <input
              value={props.promo}
              onChange={(e) => props.setPromo(e.target.value)}
              placeholder="Enter code"
              className={`${inputClass} flex-1 uppercase`}
              maxLength={40}
            />
            <button type="button" onClick={props.applyPromo} disabled={props.promoPending || !props.promo.trim()} className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-40">
              {props.promoPending ? "…" : "Apply"}
            </button>
          </div>
          {props.promoMsg && <p className={`mt-1.5 text-xs ${props.appliedPromo ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>{props.promoMsg}</p>}
        </div>
      )}
      <p className="mt-3 text-xs text-muted">Account credits are applied automatically at checkout if they cover the full amount.</p>
    </div>
  );
}

function visibleStepsClient(steps: ConfigStep[], answers: Record<string, string>) {
  return visibleSteps(steps, answers);
}
function displayValue(step: ConfigStep, value: string, versions: Version[], answers: Record<string, string>): string {
  if (step.type === "version") {
    const v = versions.find((x) => x.label === value);
    return v ? `${v.label}${v.edition ? ` (${v.edition})` : ""}` : value;
  }
  const opt = (step.options as { value: string; label: string; when?: { stepKey: string; equals: string } }[]).find(
    (o) => o.value === value && (!o.when || answers[o.when.stepKey] === o.when.equals),
  );
  return opt?.label ?? value;
}

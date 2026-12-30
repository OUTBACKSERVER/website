// Shared ordering helpers — safe to import from client components.

export const BILLING_PERIODS = [
  { key: "month", label: "Monthly", months: 1 },
  { key: "quarter", label: "Quarterly", months: 3 },
  { key: "semiannual", label: "Semi-annually", months: 6 },
  { key: "annual", label: "Annually", months: 12 },
] as const;

export type BillingPeriod = (typeof BILLING_PERIODS)[number]["key"];

export function periodMonths(period: string): number {
  return BILLING_PERIODS.find((p) => p.key === period)?.months ?? 1;
}

export function periodLabel(period: string): string {
  return BILLING_PERIODS.find((p) => p.key === period)?.label ?? "Monthly";
}

export type StepOption = { value: string; label: string; description?: string; when?: { stepKey: string; equals: string } };
export type StepValidation = { minLength?: number; maxLength?: number; pattern?: string; patternMessage?: string };
export type StepDependency = { stepKey?: string; equals?: string };

export type ConfigStep = {
  id: string;
  key: string;
  title: string;
  helpText: string;
  type: string; // text | select | version
  required: boolean;
  sortOrder: number;
  options: StepOption[];
  validation: StepValidation;
  dependsOn: StepDependency;
};

/** A step is visible when its dependency matches the current answers. */
export function stepVisible(step: Pick<ConfigStep, "dependsOn">, answers: Record<string, string>): boolean {
  const dep = step.dependsOn;
  if (!dep?.stepKey || dep.equals === undefined) return true;
  return answers[dep.stepKey] === dep.equals;
}

/** Options filtered by their own `when` conditions. */
export function visibleOptions(step: Pick<ConfigStep, "options">, answers: Record<string, string>): StepOption[] {
  return (step.options as StepOption[]).filter((o) => !o.when || answers[o.when.stepKey] === o.when.equals);
}

export function visibleSteps<T extends Pick<ConfigStep, "dependsOn">>(steps: T[], answers: Record<string, string>): T[] {
  return steps.filter((s) => stepVisible(s, answers));
}

/** Validate one answer against a step's rules. Returns error message or null. */
export function validateAnswer(step: ConfigStep, value: string): string | null {
  const v = value.trim();
  if (step.required && !v) return "This field is required.";
  if (!v) return null;
  const val = step.validation ?? {};
  if (val.minLength && v.length < val.minLength) return `Must be at least ${val.minLength} characters.`;
  if (val.maxLength && v.length > val.maxLength) return `Must be at most ${val.maxLength} characters.`;
  if (val.pattern) {
    try {
      if (!new RegExp(val.pattern).test(v)) return val.patternMessage || "Invalid format.";
    } catch {
      /* invalid pattern configured — skip */
    }
  }
  return null;
}

/** Compute order pricing. monthlyCents is the per-month price for the chosen plan. */
export function computeTotals(monthlyCents: number, period: string, discountPct: number) {
  const months = periodMonths(period);
  const subtotalCents = monthlyCents * months;
  const discountCents = Math.round((subtotalCents * discountPct) / 100);
  return { months, subtotalCents, discountCents, totalCents: subtotalCents - discountCents };
}

/** Optional monthly extras for standalone VPS/dedicated orders (unit prices, per month). */
export const EXTRA_PRICING = {
  ramGb: { unitCents: 50, max: 512, label: "Extra RAM", unit: "GB" },
  storageGb: { unitCents: 2, max: 1024, min: 250, label: "Extra storage", unit: "GB" },
  bandwidthGbps: { unitCents: 500, max: 10, label: "Extra bandwidth", unit: "Gbit" },
} as const;

export type PlanExtras = { ramGb: number; storageGb: number; bandwidthGbps: number };

/** Per-plan override prices (cents/month). ipCents = per extra IP beyond the first. */
export type ExtraPricing = {
  ipCents: number;
  ramGbCents: number;
  storageGbCents: number;
  bandwidthGbpsCents: number;
};

export const DEFAULT_EXTRA_PRICING: ExtraPricing = {
  ipCents: 1000,          // $10 per extra IP / month
  ramGbCents: 50,         // $0.50 per GB RAM / month
  storageGbCents: 2,      // $0.02 per GB storage / month
  bandwidthGbpsCents: 500, // $5 per Gbit / month
};

/** Merge a product's stored extrasPricing JSON over the defaults. */
export function mergePricing(raw: unknown): ExtraPricing {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const num = (v: unknown, fallback: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 && n <= 1000000 ? Math.round(n) : fallback;
  };
  return {
    ipCents: num(o.ipCents, DEFAULT_EXTRA_PRICING.ipCents),
    ramGbCents: num(o.ramGbCents, DEFAULT_EXTRA_PRICING.ramGbCents),
    storageGbCents: num(o.storageGbCents, DEFAULT_EXTRA_PRICING.storageGbCents),
    bandwidthGbpsCents: num(o.bandwidthGbpsCents, DEFAULT_EXTRA_PRICING.bandwidthGbpsCents),
  };
}

/** Per-plan caps on what a customer can add. 0 = unlimited (hard sanity cap applies). */
export type ExtraLimits = {
  maxIps: number;          // total IPs incl. first
  maxRamGb: number;        // extra RAM
  maxStorageGb: number;    // extra storage
  maxBandwidthGbps: number;// extra bandwidth
};

export const DEFAULT_EXTRA_LIMITS: ExtraLimits = {
  maxIps: 64,
  maxRamGb: 512,
  maxStorageGb: 1024,
  maxBandwidthGbps: 10,
};

/** Absolute ceilings applied even when a plan sets "unlimited" (0). */
export const HARD_LIMITS: ExtraLimits = {
  maxIps: 4096,
  maxRamGb: 100000,
  maxStorageGb: 1000000,
  maxBandwidthGbps: 100000,
};

/** Effective cap for a limit: plan limit, or the hard cap when unlimited (0). */
export function effectiveLimit(limits: ExtraLimits, key: keyof ExtraLimits): number {
  const v = limits[key];
  return v > 0 ? v : HARD_LIMITS[key];
}

/** Merge a product's stored extrasPricing JSON over the default limits. */
export function mergeLimits(raw: unknown): ExtraLimits {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const num = (v: unknown, fallback: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 && n <= 100000000 ? Math.floor(n) : fallback;
  };
  return {
    maxIps: num(o.maxIps, DEFAULT_EXTRA_LIMITS.maxIps),
    maxRamGb: num(o.maxRamGb, DEFAULT_EXTRA_LIMITS.maxRamGb),
    maxStorageGb: num(o.maxStorageGb, DEFAULT_EXTRA_LIMITS.maxStorageGb),
    maxBandwidthGbps: num(o.maxBandwidthGbps, DEFAULT_EXTRA_LIMITS.maxBandwidthGbps),
  };
}

/** Monthly cents for IPs beyond the first (first IP is included in the plan). */
export function ipExtraCents(ips: number, p: ExtraPricing = DEFAULT_EXTRA_PRICING): number {
  return Math.max(0, ips - 1) * p.ipCents;
}

export function emptyExtras(): PlanExtras {
  return { ramGb: 0, storageGb: 0, bandwidthGbps: 0 };
}

/** Monthly cents for extras — validates/clamps ranges, prices from plan pricing + limits. */
export function extrasMonthlyCents(e: Partial<PlanExtras>, p: ExtraPricing = DEFAULT_EXTRA_PRICING, limits: ExtraLimits = DEFAULT_EXTRA_LIMITS): number {
  const ram = Math.min(effectiveLimit(limits, "maxRamGb"), Math.max(0, Math.floor(e.ramGb ?? 0)));
  const storage = Math.min(effectiveLimit(limits, "maxStorageGb"), Math.max(0, Math.floor(e.storageGb ?? 0)));
  const bw = Math.min(effectiveLimit(limits, "maxBandwidthGbps"), Math.max(0, Math.floor(e.bandwidthGbps ?? 0)));
  return ram * p.ramGbCents + storage * p.storageGbCents + bw * p.bandwidthGbpsCents;
}

/** Validate raw extras from the client; returns null on bad input. */
export function parseExtras(raw: unknown, limits: ExtraLimits = DEFAULT_EXTRA_LIMITS): PlanExtras | null {
  if (raw === undefined || raw === null) return emptyExtras();
  if (typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const num = (v: unknown, max: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 && n <= max ? Math.floor(n) : null;
  };
  const ramGb = num(o.ramGb ?? 0, effectiveLimit(limits, "maxRamGb"));
  const storageGb = num(o.storageGb ?? 0, effectiveLimit(limits, "maxStorageGb"));
  const bandwidthGbps = num(o.bandwidthGbps ?? 0, effectiveLimit(limits, "maxBandwidthGbps"));
  if (ramGb === null || storageGb === null || bandwidthGbps === null) return null;
  return { ramGb, storageGb, bandwidthGbps };
}

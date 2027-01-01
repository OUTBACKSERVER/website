// Checkout currencies — AUD is the base/settlement currency. All catalog
// prices are stored as AUD cents; the customer picks a presentment currency
// at checkout and Stripe/PayPal convert to AUD at their own rate, so you
// always receive the same value.

export const BASE_CURRENCY = "aud";
export const BASE_CURRENCY_LABEL = "AUD";

export const CHECKOUT_CURRENCIES = [
  { code: "aud", name: "Australian Dollar", symbol: "A$" },
  { code: "usd", name: "US Dollar", symbol: "US$" },
  { code: "eur", name: "Euro", symbol: "€" },
  { code: "cad", name: "Canadian Dollar", symbol: "C$" },
  { code: "cny", name: "Chinese Yuan", symbol: "CN¥" },
  { code: "jpy", name: "Japanese Yen", symbol: "JP¥" },
] as const;

export type CheckoutCurrency = (typeof CHECKOUT_CURRENCIES)[number]["code"];
export const CHECKOUT_CURRENCY_CODES = CHECKOUT_CURRENCIES.map((c) => c.code) as CheckoutCurrency[];

// Zero-decimal currencies — providers charge whole units, no minor unit.
const ZERO_DECIMAL = new Set(["jpy"]);

// Last-resort rates (1 AUD = x units). Only used if the FX API is unreachable.
const FALLBACK_RATES: Record<CheckoutCurrency, number> = {
  aud: 1,
  usd: 0.66,
  eur: 0.6,
  cad: 0.98,
  cny: 4.72,
  jpy: 97,
};

let cache: { at: number; rates: Record<CheckoutCurrency, number> } | null = null;
const CACHE_MS = 6 * 60 * 60 * 1000;

export function isCheckoutCurrency(v: unknown): v is CheckoutCurrency {
  return typeof v === "string" && (CHECKOUT_CURRENCY_CODES as string[]).includes(v);
}

// Units of each currency per 1 AUD (e.g. rates.usd ≈ 0.66).
export async function getRates(): Promise<Record<CheckoutCurrency, number>> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.rates;
  try {
    const res = await fetch("https://api.frankfurter.app/latest?from=AUD&to=USD,EUR,CAD,CNY,JPY", {
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 21600 },
    });
    if (res.ok) {
      const data = (await res.json()) as { rates?: Record<string, number> };
      const remote = data.rates ?? {};
      const rates = { ...FALLBACK_RATES };
      for (const c of CHECKOUT_CURRENCIES) {
        const v = remote[c.code.toUpperCase()];
        if (typeof v === "number" && v > 0) rates[c.code] = v;
      }
      cache = { at: Date.now(), rates };
      return rates;
    }
  } catch {
    // FX API unreachable — fall through to fallback rates
  }
  return cache?.rates ?? FALLBACK_RATES;
}

// AUD cents -> "cents-equivalent" in `ccy` (units * 100, even for JPY) for
// storage and display. Divide by 100 to get whole units.
export function convertAudCents(
  audCents: number,
  ccy: CheckoutCurrency,
  rates: Record<CheckoutCurrency, number>,
): number {
  return Math.round(audCents * rates[ccy]);
}

// Smallest unit the payment provider expects (Stripe unit_amount / PayPal
// value base). JPY has no minor unit, so ¥980 is sent as 980 not 98000.
export function toProviderMinor(
  audCents: number,
  ccy: CheckoutCurrency,
  rates: Record<CheckoutCurrency, number>,
): number {
  const v = audCents * rates[ccy];
  return ZERO_DECIMAL.has(ccy) ? Math.round(v / 100) : Math.round(v);
}

// Decimal value string for PayPal's amount.value field.
export function toProviderValue(
  audCents: number,
  ccy: CheckoutCurrency,
  rates: Record<CheckoutCurrency, number>,
): string {
  const v = (audCents / 100) * rates[ccy];
  return ZERO_DECIMAL.has(ccy) ? String(Math.round(v)) : v.toFixed(2);
}

// Format a cents-equivalent amount (units * 100) in the given currency.
export function formatMoney(centsEquiv: number, ccy: string): string {
  const code = ccy.toUpperCase();
  try {
    return new Intl.NumberFormat("en-AU", {
      style: "currency",
      currency: code,
      ...(ZERO_DECIMAL.has(code.toLowerCase())
        ? { maximumFractionDigits: 0 }
        : { minimumFractionDigits: 2 }),
    }).format(centsEquiv / 100);
  } catch {
    return `${code} ${(centsEquiv / 100).toFixed(2)}`;
  }
}

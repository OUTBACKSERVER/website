// PayPal REST API v2 client — checkout orders (create + capture).
// Configure with PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET; PAYPAL_ENV=live
// switches from sandbox to live endpoints.

export function paypalEnabled() {
  return Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET);
}

function baseUrl() {
  return process.env.PAYPAL_ENV === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
}

let tokenCache: { token: string; expiresAt: number } | null = null;

async function accessToken(): Promise<string> {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 60_000) return tokenCache.token;
  const id = process.env.PAYPAL_CLIENT_ID!;
  const secret = process.env.PAYPAL_CLIENT_SECRET!;
  const res = await fetch(`${baseUrl()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`PayPal auth failed (${res.status})`);
  const data = (await res.json()) as { access_token: string; expires_in?: number };
  tokenCache = { token: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 32400) * 1000 };
  return data.access_token;
}

export type PayPalOrder = { id: string; approveUrl: string };

export async function createPaypalOrder(opts: {
  value: string;          // decimal amount in `currency`
  currency: string;       // ISO 4217, e.g. "AUD"
  description: string;
  customId: string;       // our payment id — returned in capture webhooks/return
  returnUrl: string;
  cancelUrl: string;
}): Promise<PayPalOrder> {
  const token = await accessToken();
  const res = await fetch(`${baseUrl()}/v2/checkout/orders`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [{
        reference_id: opts.customId,
        description: opts.description.slice(0, 127),
        amount: { currency_code: opts.currency.toUpperCase(), value: opts.value },
      }],
      application_context: {
        brand_name: "OutbackServers",
        user_action: "PAY_NOW",
        return_url: opts.returnUrl,
        cancel_url: opts.cancelUrl,
      },
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    links?: { rel: string; href: string }[];
    message?: string;
  };
  const approve = data.links?.find((l) => l.rel === "approve")?.href;
  if (!res.ok || !data.id || !approve) {
    throw new Error(`PayPal order failed: ${data.message ?? res.status}`);
  }
  return { id: data.id, approveUrl: approve };
}

export async function capturePaypalOrder(orderId: string): Promise<{ status: string }> {
  const token = await accessToken();
  const res = await fetch(`${baseUrl()}/v2/checkout/orders/${orderId}/capture`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: "{}",
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json().catch(() => ({}))) as { status?: string };
  if (!res.ok) throw new Error(`PayPal capture failed (${res.status})`);
  return { status: data.status ?? "UNKNOWN" };
}

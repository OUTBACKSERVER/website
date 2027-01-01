import { prisma } from "@/lib/prisma";
import { stripe, stripeEnabled, createCheckoutSession } from "@/lib/stripe";
import { paypalEnabled, createPaypalOrder } from "@/lib/paypal";
import { convertAudCents, toProviderValue, isCheckoutCurrency, getRates, type CheckoutCurrency } from "@/lib/currency";

export type PaymentProvider = "stripe" | "paypal";

export function parseProvider(v: unknown): PaymentProvider {
  return v === "paypal" ? "paypal" : "stripe";
}

// Record a pending payment for `audCents` presented in `ccy`, then start the
// chosen provider's checkout. Returns the URL the client should redirect to.
export async function startProviderCheckout(opts: {
  provider: PaymentProvider;
  audCents: number;
  ccy: string;
  userId: string;
  email?: string | null;
  description: string;
  orderId?: string;
  productId?: string;
  memo?: string | null;
  origin: string;
  // Store the payment ledger row in AUD instead of the presentment currency
  // (used for donations so goal totals stay exact).
  recordAud?: boolean;
}): Promise<{ url: string } | { error: string }> {
  const ccy: CheckoutCurrency = isCheckoutCurrency(opts.ccy) ? opts.ccy : "aud";
  const rates = await getRates();
  const amountCents = opts.recordAud ? opts.audCents : convertAudCents(opts.audCents, ccy, rates);
  const ledgerCurrency = opts.recordAud ? "AUD" : ccy;

  if (opts.provider === "paypal") {
    if (!paypalEnabled()) return { error: "PayPal isn't configured yet — please pay with Stripe." };
    const payment = await prisma.payment.create({
      data: {
        userId: opts.userId,
        amountCents,
        currency: ledgerCurrency,
        status: "pending",
        provider: "paypal",
        memo: opts.memo ?? null,
      },
    });
    if (opts.orderId) {
      await prisma.order.update({ where: { id: opts.orderId }, data: { paymentId: payment.id } });
    }
    try {
      const order = await createPaypalOrder({
        value: toProviderValue(opts.audCents, ccy, rates),
        currency: ccy.toUpperCase(),
        description: opts.description,
        customId: payment.id,
        returnUrl: `${opts.origin}/api/paypal/return`,
        cancelUrl: `${opts.origin}/api/paypal/cancel?payment=${payment.id}`,
      });
      await prisma.payment.update({ where: { id: payment.id }, data: { reference: order.id } });
      return { url: order.approveUrl };
    } catch (e) {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: "failed" } }).catch(() => {});
      return { error: e instanceof Error ? e.message : "PayPal checkout failed" };
    }
  }

  const s = stripe();
  if (!s || !stripeEnabled()) return { error: "no payment provider configured" };

  const payment = await prisma.payment.create({
    data: {
      userId: opts.userId,
      amountCents,
      currency: ledgerCurrency,
      status: "pending",
      provider: "stripe",
      memo: opts.memo ?? null,
    },
  });
  if (opts.orderId) {
    await prisma.order.update({ where: { id: opts.orderId }, data: { paymentId: payment.id } });
  }

  const session = await createCheckoutSession(s, {
    audCents: opts.audCents,
    ccy,
    rates,
    description: opts.description,
    email: opts.email,
    paymentId: payment.id,
    userId: opts.userId,
    orderId: opts.orderId,
    productId: opts.productId,
    origin: opts.origin,
  });
  await prisma.payment.update({ where: { id: payment.id }, data: { reference: session.id } });
  return { url: `/pay?payment=${payment.id}` };
}

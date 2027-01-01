import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { toProviderMinor, type CheckoutCurrency } from "@/lib/currency";

let client: Stripe | null = null;

export function stripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  client ??= new Stripe(key);
  return client;
}

export function stripeEnabled() {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

// Create an embedded Checkout Session for `audCents` (AUD cents) presented in
// the customer's chosen currency. Stripe converts to your AUD settlement
// automatically. `automatic_payment_methods` shows every payment method
// enabled for that currency in the Stripe dashboard (card, Link, Cash App
// Pay, Amazon Pay, Klarna, Afterpay, …).
export async function createCheckoutSession(
  s: Stripe,
  opts: {
    audCents: number;
    ccy: CheckoutCurrency;
    rates: Record<CheckoutCurrency, number>;
    description: string;
    email?: string | null;
    paymentId: string;
    userId: string;
    orderId?: string;
    productId?: string;
    origin: string;
  },
): Promise<Stripe.Checkout.Session> {
  return s.checkout.sessions.create({
    mode: "payment",
    customer_email: opts.email ?? undefined,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: opts.ccy,
        unit_amount: toProviderMinor(opts.audCents, opts.ccy, opts.rates),
        product_data: { name: opts.description },
      },
    }],
    metadata: {
      paymentId: opts.paymentId,
      userId: opts.userId,
      ...(opts.orderId ? { orderId: opts.orderId } : {}),
      ...(opts.productId ? { productId: opts.productId } : {}),
    },
    ui_mode: "form",
    // Filter on Stripe's dynamically eligible set — card plus the extra
    // methods enabled in the dashboard (Link, Cash App Pay, Amazon Pay,
    // Klarna, Afterpay…). Ineligible ones are hidden automatically.
    allowed_payment_method_types: ["card", "link", "cashapp", "amazon_pay", "klarna", "afterpay_clearpay"],
    billing_address_collection: "auto",
    phone_number_collection: { enabled: false },
    automatic_tax: { enabled: false },
    submit_type: "auto",
    integration_identifier: "custom_embedded_web_0001",
    return_url: `${opts.origin}/api/pay/return?session_id={CHECKOUT_SESSION_ID}`,
  });
}

export async function fulfillPayment(paymentId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment || payment.status === "paid") return;
  await prisma.payment.update({ where: { id: payment.id }, data: { status: "paid" } });

  // Order checkout — mark the order paid; the panel worker provisions the server.
  const order = await prisma.order.findFirst({ where: { paymentId: payment.id, status: "PENDING_PAYMENT" } });
  if (order) {
    await prisma.order.update({ where: { id: order.id }, data: { status: "PAID" } });
    return;
  }

  // Donations have no order/subscription — just record them as paid.
  if (payment.memo?.startsWith("Donation")) return;

  // Activate the customer's newest pending subscription for this payment's user.
  if (!payment.userId) return;
  const sub = await prisma.subscription.findFirst({
    where: { userId: payment.userId, status: "pending_payment" },
    include: { product: true },
    orderBy: { createdAt: "desc" },
  });
  if (sub) {
    const renewsAt = new Date();
    renewsAt.setMonth(renewsAt.getMonth() + (sub.product.interval === "year" ? 12 : 1));
    await prisma.subscription.update({ where: { id: sub.id }, data: { status: "active", renewsAt } });
  }
}

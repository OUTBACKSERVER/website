import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { sendEmail, emailLayout } from "@/lib/email";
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
  const order = await prisma.order.findFirst({
    where: { paymentId: payment.id, status: "PENDING_PAYMENT" },
    include: { user: { select: { email: true, username: true } } },
  });
  if (order) {
    await prisma.order.update({ where: { id: order.id }, data: { status: "PAID" } });
    void sendOrderEmails(order, payment).catch(() => {});
    return;
  }

  // Donations have no order/subscription — just record them as paid.
  if (payment.memo?.startsWith("Donation")) {
    void sendDonationReceipt(payment).catch(() => {});
    return;
  }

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
    const buyer = await prisma.user.findUnique({ where: { id: payment.userId }, select: { email: true, username: true } });
    if (buyer?.email) {
      void sendEmail(
        buyer.email,
        `Payment receipt — ${money(payment.amountCents, payment.currency)}`,
        emailLayout(
          "Payment receipt",
          `<p>Hi ${buyer.username},</p>
           <p>Thanks for your payment of <strong>${money(payment.amountCents, payment.currency)}</strong> via ${payment.provider || "card"}.</p>
           <p>This activates your <strong>${sub.product.name}</strong> subscription, renewing ${renewsAt.toUTCString().slice(0, 16)}.</p>`,
        ),
      ).catch(() => {});
    }
  }
}

function money(cents: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-AU", { style: "currency", currency: (currency || "AUD").toUpperCase() }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`;
  }
}

async function sendOrderEmails(
  order: { id: string; name: string; totalCents: number; currency: string; user: { email: string | null; username: string } },
  payment: { amountCents: number; currency: string; provider: string },
) {
  if (!order.user.email) return;
  const amount = money(order.totalCents, order.currency || payment.currency);
  const paid = money(payment.amountCents, payment.currency);
  await sendEmail(
    order.user.email,
    `Order confirmed — ${order.name} (${amount})`,
    emailLayout(
      "Order confirmed",
      `<p>Hi ${order.user.username},</p>
       <p>Your order for <strong>${order.name}</strong> is confirmed — <strong>${amount}</strong> paid via ${payment.provider || "card"} (${paid}).</p>
       <p>Your server is being provisioned and will appear in your panel dashboard shortly.</p>
       <p>You can track progress and manage it from your panel.</p>`,
    ),
  );
  await sendEmail(
    order.user.email,
    `Payment receipt — ${paid}`,
    emailLayout(
      "Payment receipt",
      `<p>Hi ${order.user.username},</p>
       <p>We received <strong>${paid}</strong> via ${payment.provider || "card"} for order <strong>${order.name}</strong>.</p>
       <p>Keep this email for your records. Questions? Reply to this email or open a support ticket.</p>`,
    ),
  );
}

async function sendDonationReceipt(payment: { amountCents: number; currency: string; provider: string; userId: string | null; memo: string | null }) {
  if (!payment.userId) return;
  const user = await prisma.user.findUnique({ where: { id: payment.userId }, select: { email: true, username: true } });
  if (!user?.email) return;
  const amount = money(payment.amountCents, payment.currency);
  const note = payment.memo?.replace(/^Donation\s*[-–—:]?\s*/i, "") ?? "";
  await sendEmail(
    user.email,
    `Donation receipt — ${amount}`,
    emailLayout(
      "Thank you for your donation!",
      `<p>Hi ${user.username},</p>
       <p>We received your donation of <strong>${amount}</strong> via ${payment.provider || "card"}.</p>
       ${note ? `<p><em>"${note}"</em></p>` : ""}
       <p>It means a lot — thank you for supporting OutbackServers.</p>`,
    ),
  );
}

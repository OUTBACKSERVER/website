import Stripe from "stripe";
import { prisma } from "@/lib/prisma";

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

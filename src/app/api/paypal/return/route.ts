import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { paypalEnabled, capturePaypalOrder } from "@/lib/paypal";
import { fulfillPayment } from "@/lib/stripe";

// PayPal redirects here after the customer approves the payment.
// We capture the order server-side, then fulfill like the Stripe webhook does.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const orderId = url.searchParams.get("token");
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? url.origin;

  if (!orderId || !paypalEnabled()) {
    return NextResponse.redirect(`${origin}/dashboard`);
  }

  const payment = await prisma.payment.findFirst({
    where: { reference: orderId, provider: "paypal" },
  });
  if (!payment) {
    return NextResponse.redirect(`${origin}/dashboard?payment=notfound`);
  }
  if (payment.status === "paid") {
    return NextResponse.redirect(await redirectFor(payment));
  }

  try {
    const captured = await capturePaypalOrder(orderId);
    if (captured.status === "COMPLETED") {
      await prisma.payment.updateMany({
        where: { id: payment.id, status: "pending" },
        data: { status: "paid" },
      });
      await fulfillPayment(payment.id);
      return NextResponse.redirect(await redirectFor(payment));
    }
  } catch {
    // Capture failed — leave payment pending; user can retry from dashboard.
  }
  return NextResponse.redirect(`${origin}/dashboard?payment=pending`);
}

async function redirectFor(payment: { id: string; memo: string | null }) {
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const order = await prisma.order.findFirst({ where: { paymentId: payment.id } });
  if (order) return `${origin}/dashboard?order=${order.id}&paid=1`;
  if (payment.memo?.startsWith("Donation")) return `${origin}/dashboard?donated=1`;
  return `${origin}/dashboard?paid=1`;
}

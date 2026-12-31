import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { stripe, stripeEnabled, fulfillPayment } from "@/lib/stripe";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const sessionId = url.searchParams.get("session_id");
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? url.origin;

  if (!sessionId || !stripeEnabled()) {
    return NextResponse.redirect(`${origin}/dashboard`);
  }

  const s = stripe();
  const session = await s!.checkout.sessions.retrieve(sessionId);

  const paymentId = session.metadata?.paymentId;
  const orderId = session.metadata?.orderId;

  if ((session.payment_status === "paid" || session.status === "complete") && paymentId) {
    // Idempotent — webhook may have already fulfilled this.
    await fulfillPayment(paymentId);

    if (orderId) {
      return NextResponse.redirect(`${origin}/dashboard?order=${orderId}&paid=1`);
    }
    const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
    if (payment?.memo?.startsWith("Donation")) {
      return NextResponse.redirect(`${origin}/dashboard?donated=1`);
    }
    return NextResponse.redirect(`${origin}/dashboard?paid=1`);
  }

  // Unpaid/failed/expired — send them back to the dashboard where the
  // order still shows as awaiting payment.
  if (orderId) {
    return NextResponse.redirect(`${origin}/dashboard?order=${orderId}`);
  }
  return NextResponse.redirect(`${origin}/dashboard?payment=pending`);
}

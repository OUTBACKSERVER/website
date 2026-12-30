import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { fulfillPayment } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";

export const instant = false;

export async function POST(req: Request) {
  const s = stripe();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!s || !webhookSecret) return NextResponse.json({ error: "stripe not configured" }, { status: 503 });

  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "missing signature" }, { status: 400 });

  const body = await req.text();
  let event;
  try {
    event = s.webhooks.constructEvent(body, signature, webhookSecret);
  } catch {
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const paymentId = session.metadata?.paymentId;
    if (paymentId) {
      await prisma.payment.updateMany({
        where: { id: paymentId, status: "pending" },
        data: { status: "paid", reference: session.id },
      });
      await fulfillPayment(paymentId);
    }
  }
  if (event.type === "checkout.session.expired") {
    const session = event.data.object;
    if (session.metadata?.paymentId) {
      await prisma.payment.updateMany({ where: { id: session.metadata.paymentId, status: "pending" }, data: { status: "failed" } });
    }
  }

  return NextResponse.json({ received: true });
}

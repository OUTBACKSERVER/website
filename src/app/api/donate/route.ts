import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { stripe, stripeEnabled } from "@/lib/stripe";
import { getSiteName } from "@/lib/settings";

const MIN_CENTS = 100;   // $1
const MAX_CENTS = 1000000; // $10,000

export async function POST(req: Request) {
  const ctx = await getSession();
  if (!ctx) return NextResponse.json({ error: "login required" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { amountDollars?: number; message?: string };
  const cents = Math.round(Number(body.amountDollars) * 100);
  if (!Number.isFinite(cents) || cents < MIN_CENTS || cents > MAX_CENTS) {
    return NextResponse.json({ error: "Amount must be between $1 and $10,000." }, { status: 400 });
  }
  const message = (body.message ?? "").trim().slice(0, 500);
  const memo = message ? `Donation: ${message}` : "Donation";

  const s = stripe();
  if (!s || !stripeEnabled()) {
    await prisma.payment.create({
      data: { userId: ctx.user.id, amountCents: cents, currency: "USD", status: "pending", provider: "manual", memo },
    });
    return NextResponse.json({ url: "/dashboard?donated=pending" });
  }

  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const payment = await prisma.payment.create({
    data: { userId: ctx.user.id, amountCents: cents, currency: "usd", status: "pending", provider: "stripe", memo },
  });

  const session = await s.checkout.sessions.create({
    mode: "payment",
    customer_email: ctx.user.email ?? undefined,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: cents,
        product_data: { name: `Donation to ${await getSiteName()}` },
      },
    }],
    metadata: { paymentId: payment.id, userId: ctx.user.id },
    ui_mode: "form",
    billing_address_collection: "auto",
    phone_number_collection: { enabled: false },
    automatic_tax: { enabled: false },
    submit_type: "auto",
    integration_identifier: "custom_embedded_web_0001",
    return_url: `${origin}/api/pay/return?session_id={CHECKOUT_SESSION_ID}`,
  });
  await prisma.payment.update({ where: { id: payment.id }, data: { reference: session.id } });
  return NextResponse.json({ url: `/pay?payment=${payment.id}` });
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { stripe, stripeEnabled } from "@/lib/stripe";
import { isDevMode } from "@/lib/dev";
import { checkPromo, redeemPromo } from "@/lib/promo";
import { getCheckoutEnabled } from "@/lib/settings";

export async function POST(req: Request) {
  const ctx = await getSession();
  if (!ctx) return NextResponse.json({ error: "login required" }, { status: 401 });
  if (!(await getCheckoutEnabled())) {
    return NextResponse.json({ error: "Checkout is currently disabled." }, { status: 403 });
  }

  const { productId, promo: rawPromo } = await req.json().catch(() => ({}));
  const product = typeof productId === "string" ? await prisma.product.findUnique({ where: { id: productId } }) : null;
  if (!product || !product.active || product.outOfStock) return NextResponse.json({ error: "product unavailable" }, { status: 400 });

  // Optional promo code — validated server-side against this product.
  let promoCode = "";
  let chargeCents = product.priceCents;
  if (typeof rawPromo === "string" && rawPromo.trim()) {
    const promo = await checkPromo(rawPromo, product.id);
    if (!promo.ok) return NextResponse.json({ error: promo.error }, { status: 400 });
    promoCode = promo.code;
    chargeCents = Math.max(0, chargeCents - promo.discountCents(chargeCents));
    if (chargeCents === 0) await redeemPromo(promoCode);
  }
  const memo = promoCode ? `Promo code: ${promoCode}` : null;

  // Dev mode → free instant activation.
  if (await isDevMode()) {
    const renewsAt = new Date();
    renewsAt.setMonth(renewsAt.getMonth() + (product.interval === "year" ? 12 : 1));
    await prisma.$transaction([
      prisma.payment.create({
        data: { userId: ctx.user.id, amountCents: chargeCents, currency: product.currency, status: "paid", provider: "dev", memo: "Dev mode — free checkout" },
      }),
      prisma.subscription.create({
        data: { userId: ctx.user.id, productId: product.id, status: "active", renewsAt },
      }),
    ]);
    return NextResponse.json({ url: "/dashboard?paid=dev" });
  }

  // Fully covered by promo → free instant activation.
  if (chargeCents === 0) {
    const renewsAt = new Date();
    renewsAt.setMonth(renewsAt.getMonth() + (product.interval === "year" ? 12 : 1));
    await prisma.$transaction([
      prisma.payment.create({
        data: { userId: ctx.user.id, amountCents: 0, currency: product.currency, status: "paid", provider: "promo", memo },
      }),
      prisma.subscription.create({
        data: { userId: ctx.user.id, productId: product.id, status: "active", renewsAt },
      }),
    ]);
    return NextResponse.json({ url: "/dashboard?paid=promo" });
  }

  // Credits cover the full price → instant activation, no payment provider needed.
  const buyer = await prisma.user.findUnique({ where: { id: ctx.user.id }, select: { creditsCents: true } });
  if (buyer && buyer.creditsCents >= chargeCents) {
    const renewsAt = new Date();
    renewsAt.setMonth(renewsAt.getMonth() + (product.interval === "year" ? 12 : 1));
    const [, , payment] = await prisma.$transaction([
      prisma.user.update({
        where: { id: ctx.user.id },
        data: { creditsCents: { decrement: chargeCents } },
      }),
      prisma.creditTransaction.create({
        data: { userId: ctx.user.id, amountCents: -chargeCents, reason: `Purchase: ${product.name}` },
      }),
      prisma.payment.create({
        data: { userId: ctx.user.id, amountCents: chargeCents, currency: product.currency, status: "paid", provider: "credits", memo },
      }),
      prisma.subscription.create({
        data: { userId: ctx.user.id, productId: product.id, status: "active", renewsAt },
      }),
    ]);
    return NextResponse.json({ url: "/dashboard?paid=credits", paymentId: payment.id });
  }

  const s = stripe();
  if (!s || !stripeEnabled()) {
    // No Stripe keys — fall back to manual pending order.
    const [payment] = await prisma.$transaction([
      prisma.payment.create({ data: { userId: ctx.user.id, amountCents: chargeCents, currency: product.currency, status: "pending", provider: "manual", memo } }),
      prisma.subscription.create({ data: { userId: ctx.user.id, productId: product.id, status: "pending_payment" } }),
    ]);
    return NextResponse.json({ url: "/dashboard?ordered=1", paymentId: payment.id });
  }

  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const payment = await prisma.payment.create({
    data: { userId: ctx.user.id, amountCents: chargeCents, currency: product.currency.toLowerCase(), status: "pending", provider: "stripe", memo },
  });
  await prisma.subscription.create({ data: { userId: ctx.user.id, productId: product.id, status: "pending_payment" } });

  const session = await s.checkout.sessions.create({
    mode: "payment",
    customer_email: ctx.user.email,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: product.currency.toLowerCase(),
        unit_amount: chargeCents,
        product_data: { name: `${product.name} (${product.interval})` },
      },
    }],
    metadata: { paymentId: payment.id, userId: ctx.user.id, productId: product.id },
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

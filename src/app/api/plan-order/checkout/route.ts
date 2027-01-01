import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { stripeEnabled } from "@/lib/stripe";
import { paypalEnabled } from "@/lib/paypal";
import { startProviderCheckout, parseProvider } from "@/lib/checkout";
import { computeTotals, periodMonths, parseExtras, extrasMonthlyCents, ipExtraCents, mergePricing, mergeLimits, effectiveLimit } from "@/lib/order";
import { getPlanRegions } from "@/lib/regions";
import { getPlanOs } from "@/lib/os";
import { isDevMode } from "@/lib/dev";
import { checkPromo, redeemPromo } from "@/lib/promo";
import { getCheckoutEnabled } from "@/lib/settings";

const NAME_RE = /^[\w .\-[\]()]+$/;

type Body = {
  productId?: string;
  name?: string;
  os?: string;
  ips?: number;
  region?: string;
  extras?: unknown;
  period?: string;
  promo?: string;
  currency?: string;
  provider?: string;
};

export async function POST(req: Request) {
  const ctx = await getSession();
  if (!ctx) return NextResponse.json({ error: "login required" }, { status: 401 });
  if (!(await getCheckoutEnabled())) {
    return NextResponse.json({ error: "Checkout is currently disabled." }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as Body;
  const { productId, period = "month" } = body;
  const name = (body.name ?? "").trim();
  const os = (body.os ?? "").trim();
  const ips = Math.floor(Number(body.ips ?? 1));
  const region = (body.region ?? "").trim().slice(0, 120);

  if (!productId) return NextResponse.json({ error: "Missing product." }, { status: 400 });
  if (name.length < 3 || name.length > 64 || !NAME_RE.test(name)) {
    return NextResponse.json({ error: "Server name must be 3–64 chars (letters, numbers, spaces, . - _ ( ) [ ])." }, { status: 400 });
  }
  if (os.length < 2 || os.length > 120) return NextResponse.json({ error: "Invalid operating system." }, { status: 400 });
  if (!Number.isInteger(ips) || ips < 1 || ips > 4096) return NextResponse.json({ error: "Invalid IP count." }, { status: 400 });

  // ---- Validate plan server-side ----
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product || !product.active || product.outOfStock || (product.type !== "vps" && product.type !== "dedicated")) {
    return NextResponse.json({ error: "Plan unavailable." }, { status: 400 });
  }

  const pricing = mergePricing(product.extrasPricing);
  const limits = mergeLimits(product.extrasPricing);
  if (ips > effectiveLimit(limits, "maxIps")) {
    return NextResponse.json({ error: `This plan allows up to ${effectiveLimit(limits, "maxIps")} IP addresses.` }, { status: 400 });
  }
  const extras = parseExtras(body.extras, limits);
  if (!extras) return NextResponse.json({ error: "Invalid resource extras." }, { status: 400 });

  // OS must be one the admin offers for this plan type.
  const allowedOs = await getPlanOs(product.type === "vps" ? "vps" : "dedicated");
  if (!allowedOs.includes(os)) {
    return NextResponse.json({ error: "Selected operating system is unavailable for this plan." }, { status: 400 });
  }

  // Region must be one the plan allows (plan.regions, or all regions of that
  // type when unrestricted). Empty = customer doesn't care.
  if (region) {
    const allowed = product.regions.length > 0
      ? product.regions
      : await getPlanRegions(product.type === "vps" ? "vps" : "dedicated");
    if (!allowed.includes(region)) {
      return NextResponse.json({ error: "Selected region is unavailable for this plan." }, { status: 400 });
    }
  }

  // ---- Price (server-side, never trust the client) ----
  const months = periodMonths(period);
  if (months < 1 || months > 12) return NextResponse.json({ error: "Invalid billing period." }, { status: 400 });
  const addonCents = ipExtraCents(ips, pricing) + extrasMonthlyCents(extras, pricing, limits);
  const monthlyCents = product.priceCents + addonCents;
  const discountRow = await prisma.setting.findUnique({ where: { key: `billing.discount.${period}` } });
  const discountPct = Math.min(90, Math.max(0, parseFloat(discountRow?.value ?? "0") || 0));
  const { subtotalCents, discountCents: periodDiscountCents, totalCents: _t } = computeTotals(monthlyCents, period, discountPct);

  // Optional promo code — validated server-side against this product.
  let promoCode = "";
  let discountCents = periodDiscountCents;
  if (body.promo) {
    const promo = await checkPromo(body.promo, product.id);
    if (!promo.ok) return NextResponse.json({ error: promo.error }, { status: 400 });
    promoCode = promo.code;
    discountCents = Math.min(subtotalCents, discountCents + promo.discountCents(subtotalCents));
  }
  const totalCents = subtotalCents - discountCents;

  const config = { os, ips: String(ips), region, extras };

  // ---- Dev mode / credits cover the full amount → paid instantly ----
  const devMode = await isDevMode();
  const buyer = await prisma.user.findUnique({ where: { id: ctx.user.id }, select: { creditsCents: true, email: true } });
  if (devMode || (buyer && buyer.creditsCents >= totalCents)) {
    const order = await prisma.$transaction(async (tx) => {
      const o = await tx.order.create({
        data: {
          userId: ctx.user.id,
          productId: product.id,
          name: name.slice(0, 64),
          config,
          billingPeriod: period,
          months,
          subtotalCents,
          discountCents,
          totalCents,
          currency: "AUD",
          status: "PAID",
          promoCode,
        },
      });
      const p = await tx.payment.create({
        data: {
          userId: ctx.user.id, amountCents: totalCents, currency: "AUD",
          status: "paid", provider: devMode ? "dev" : "credits",
          memo: devMode ? "Dev mode — free checkout" : null,
        },
      });
      await tx.order.update({ where: { id: o.id }, data: { paymentId: p.id } });
      if (!devMode && buyer) {
        await tx.user.update({ where: { id: ctx.user.id }, data: { creditsCents: { decrement: totalCents } } });
        await tx.creditTransaction.create({
          data: { userId: ctx.user.id, amountCents: -totalCents, reason: `Order: ${product.name} — ${name}`.slice(0, 200) },
        });
      }
      if (promoCode) await redeemPromo(promoCode);
      return o;
    });
    return NextResponse.json({ url: `/dashboard?order=${order.id}&paid=1` });
  }

  // ---- Record pending order + payment ----
  const order = await prisma.order.create({
    data: {
      userId: ctx.user.id,
      productId: product.id,
      name: name.slice(0, 64),
      config,
      billingPeriod: period,
      months,
      subtotalCents,
      discountCents,
      totalCents,
      currency: "AUD",
      status: "PENDING_PAYMENT",
      promoCode,
    },
  });
  if (promoCode) await redeemPromo(promoCode);

  // ---- No payment provider configured → manual pending payment ----
  if (!stripeEnabled() && !paypalEnabled()) {
    const payment = await prisma.payment.create({
      data: { userId: ctx.user.id, amountCents: totalCents, currency: "AUD", status: "pending", provider: "manual" },
    });
    await prisma.order.update({ where: { id: order.id }, data: { paymentId: payment.id } });
    return NextResponse.json({ url: `/dashboard?order=${order.id}&ordered=1` });
  }

  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const result = await startProviderCheckout({
    provider: parseProvider(body.provider),
    audCents: totalCents,
    ccy: typeof body.currency === "string" ? body.currency : "aud",
    userId: ctx.user.id,
    email: ctx.user.email,
    description: `${product.name} — ${name}`,
    orderId: order.id,
    productId: product.id,
    origin,
  });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 503 });
  return NextResponse.json({ url: result.url });
}

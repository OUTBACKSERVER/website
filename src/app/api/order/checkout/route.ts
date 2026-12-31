import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { stripe, stripeEnabled } from "@/lib/stripe";
import { computeTotals, periodMonths, stepVisible, validateAnswer, visibleOptions, type ConfigStep, type StepOption } from "@/lib/order";
import { isDevMode } from "@/lib/dev";
import { checkPromo, redeemPromo } from "@/lib/promo";
import { getCheckoutEnabled } from "@/lib/settings";

const STALE_MS = 90_000;

type AnswerMap = Record<string, string>;

export async function POST(req: Request) {
  const ctx = await getSession();
  if (!ctx) return NextResponse.json({ error: "login required" }, { status: 401 });
  if (!(await getCheckoutEnabled())) {
    return NextResponse.json({ error: "Checkout is currently disabled." }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    gameSlug?: string;
    answers?: AnswerMap;
    gamePlanId?: string;
    nodeId?: string;
    period?: string;
    promo?: string;
  };
  const { gameSlug, gamePlanId, nodeId, period = "month" } = body;
  const answers = (body.answers ?? {}) as AnswerMap;
  if (!gameSlug || !gamePlanId || !nodeId) {
    return NextResponse.json({ error: "Missing order fields." }, { status: 400 });
  }

  // ---- Load and validate the game ----
  const game = await prisma.game.findUnique({
    where: { slug: gameSlug },
    include: {
      steps: { orderBy: { sortOrder: "asc" } },
      versions: { where: { active: true } },
      plans: { where: { active: true }, include: { product: true } },
    },
  });
  if (!game || !game.active) return NextResponse.json({ error: "Game unavailable." }, { status: 400 });
  if (!game.templateId) {
    return NextResponse.json({ error: "This game isn't provisionable yet — an admin needs to assign a server template." }, { status: 400 });
  }

  // ---- Validate config answers against DB-defined steps ----
  const steps = game.steps.map((s) => ({
    id: s.id, key: s.key, title: s.title, helpText: s.helpText, type: s.type,
    required: s.required, sortOrder: s.sortOrder,
    options: s.options as StepOption[], validation: s.validation as ConfigStep["validation"],
    dependsOn: s.dependsOn as ConfigStep["dependsOn"],
  }));
  const cleanAnswers: AnswerMap = {};
  for (const step of steps) {
    if (!stepVisible(step, answers)) continue;
    const raw = answers[step.key];
    const value = typeof raw === "string" ? raw.trim().slice(0, 500) : "";
    const err = validateAnswer(step, value);
    if (err) return NextResponse.json({ error: `${step.title}: ${err}` }, { status: 400 });
    if (step.type === "select") {
      const opts = visibleOptions(step, answers);
      if (!opts.some((o) => o.value === value)) {
        return NextResponse.json({ error: `${step.title}: invalid option.` }, { status: 400 });
      }
    }
    if (step.type === "version") {
      const edition = answers.edition ?? "";
      const ok = game.versions.some(
        (v) => v.label === value && (!edition || v.edition === "" || v.edition === edition),
      );
      if (!ok) return NextResponse.json({ error: `${step.title}: invalid version.` }, { status: 400 });
    }
    if (value) cleanAnswers[step.key] = value;
  }

  // ---- Validate plan ----
  const gamePlan = game.plans.find((gp) => gp.id === gamePlanId && gp.product.active && !gp.product.outOfStock);
  if (!gamePlan) return NextResponse.json({ error: "Plan unavailable." }, { status: 400 });
  const monthlyCents = gamePlan.priceCents ?? gamePlan.product.priceCents;

  // ---- Validate node ----
  const node = await prisma.node.findUnique({ where: { id: nodeId } });
  if (!node || node.maintenance) return NextResponse.json({ error: "Location unavailable." }, { status: 400 });
  if (!node.lastSeenAt || Date.now() - node.lastSeenAt.getTime() > STALE_MS) {
    return NextResponse.json({ error: "Selected location is offline." }, { status: 400 });
  }

  // ---- Price (server-side, never trust the client) ----
  const months = periodMonths(period);
  if (months < 1 || months > 12) return NextResponse.json({ error: "Invalid billing period." }, { status: 400 });
  const discountRow = await prisma.setting.findUnique({ where: { key: `billing.discount.${period}` } });
  const discountPct = Math.min(90, Math.max(0, parseFloat(discountRow?.value ?? "0") || 0));
  const { subtotalCents, discountCents: periodDiscountCents } = computeTotals(monthlyCents, period, discountPct);

  // Optional promo code — validated server-side against this plan's product.
  let promoCode = "";
  let discountCents = periodDiscountCents;
  if (body.promo) {
    const promo = await checkPromo(body.promo, gamePlan.productId);
    if (!promo.ok) return NextResponse.json({ error: promo.error }, { status: 400 });
    promoCode = promo.code;
    discountCents = Math.min(subtotalCents, discountCents + promo.discountCents(subtotalCents));
  }
  const totalCents = subtotalCents - discountCents;

  const serverName =
    (cleanAnswers.name ?? "").trim() ||
    `${game.name} ${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  // ---- Dev mode / credits cover the full amount → paid instantly ----
  const devMode = await isDevMode();
  const buyer = await prisma.user.findUnique({ where: { id: ctx.user.id }, select: { creditsCents: true, email: true } });
  if (devMode || (buyer && buyer.creditsCents >= totalCents)) {
    const order = await prisma.$transaction(async (tx) => {
      const o = await tx.order.create({
        data: {
          userId: ctx.user.id,
          gameId: game.id,
          productId: gamePlan.productId,
          gamePlanId: gamePlan.id,
          nodeId: node.id,
          name: serverName.slice(0, 64),
          config: cleanAnswers,
          billingPeriod: period,
          months,
          subtotalCents,
          discountCents,
          totalCents,
          currency: gamePlan.product.currency,
          status: "PAID",
          promoCode,
        },
      });
      const p = await tx.payment.create({
        data: {
          userId: ctx.user.id, amountCents: totalCents, currency: gamePlan.product.currency,
          status: "paid", provider: devMode ? "dev" : "credits",
          memo: devMode ? "Dev mode — free checkout" : null,
        },
      });
      await tx.order.update({ where: { id: o.id }, data: { paymentId: p.id } });
      if (!devMode && buyer) {
        await tx.user.update({ where: { id: ctx.user.id }, data: { creditsCents: { decrement: totalCents } } });
        await tx.creditTransaction.create({
          data: { userId: ctx.user.id, amountCents: -totalCents, reason: `Order: ${game.name} — ${serverName}`.slice(0, 200) },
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
      gameId: game.id,
      productId: gamePlan.productId,
      gamePlanId: gamePlan.id,
      nodeId: node.id,
      name: serverName.slice(0, 64),
      config: cleanAnswers,
      billingPeriod: period,
      months,
      subtotalCents,
      discountCents,
      totalCents,
      currency: gamePlan.product.currency,
      status: "PENDING_PAYMENT",
      promoCode,
    },
  });
  if (promoCode) await redeemPromo(promoCode);

  const s = stripe();
  if (!s || !stripeEnabled()) {
    const payment = await prisma.payment.create({
      data: { userId: ctx.user.id, amountCents: totalCents, currency: gamePlan.product.currency, status: "pending", provider: "manual" },
    });
    await prisma.order.update({ where: { id: order.id }, data: { paymentId: payment.id } });
    return NextResponse.json({ url: `/dashboard?order=${order.id}&ordered=1` });
  }

  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const payment = await prisma.payment.create({
    data: { userId: ctx.user.id, amountCents: totalCents, currency: gamePlan.product.currency.toLowerCase(), status: "pending", provider: "stripe" },
  });
  await prisma.order.update({ where: { id: order.id }, data: { paymentId: payment.id } });

  const session = await s.checkout.sessions.create({
    mode: "payment",
    customer_email: ctx.user.email ?? undefined,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: gamePlan.product.currency.toLowerCase(),
        unit_amount: totalCents,
        product_data: { name: `${game.name} server — ${serverName}` },
      },
    }],
    metadata: { paymentId: payment.id, userId: ctx.user.id, orderId: order.id },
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

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { stripeEnabled } from "@/lib/stripe";
import { paypalEnabled } from "@/lib/paypal";
import { startProviderCheckout, parseProvider } from "@/lib/checkout";
import { getSiteName } from "@/lib/settings";

const MIN_CENTS = 100;   // A$1
const MAX_CENTS = 1000000; // A$10,000

export async function POST(req: Request) {
  const ctx = await getSession();
  if (!ctx) return NextResponse.json({ error: "login required" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    amountDollars?: number;
    message?: string;
    currency?: string;
    provider?: string;
  };
  const cents = Math.round(Number(body.amountDollars) * 100);
  if (!Number.isFinite(cents) || cents < MIN_CENTS || cents > MAX_CENTS) {
    return NextResponse.json({ error: "Amount must be between A$1 and A$10,000." }, { status: 400 });
  }
  const message = (body.message ?? "").trim().slice(0, 500);
  const memo = message ? `Donation: ${message}` : "Donation";

  // No payment provider configured → manual pending payment.
  if (!stripeEnabled() && !paypalEnabled()) {
    await prisma.payment.create({
      data: { userId: ctx.user.id, amountCents: cents, currency: "AUD", status: "pending", provider: "manual", memo },
    });
    return NextResponse.json({ url: "/dashboard?donated=pending" });
  }

  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const result = await startProviderCheckout({
    provider: parseProvider(body.provider),
    audCents: cents,
    ccy: typeof body.currency === "string" ? body.currency : "aud",
    userId: ctx.user.id,
    email: ctx.user.email,
    description: `Donation to ${await getSiteName()}`,
    memo,
    origin,
    recordAud: true,
  });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 503 });
  return NextResponse.json({ url: result.url });
}

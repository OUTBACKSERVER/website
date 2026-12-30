import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { checkPromo } from "@/lib/promo";

// Preview a promo code's discount for a given product + order amount.
// Checkout re-validates server-side — this is display-only.
export async function POST(req: Request) {
  const ctx = await getSession();
  if (!ctx) return NextResponse.json({ error: "login required" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { code?: string; productId?: string; amountCents?: number };
  if (!body.productId) return NextResponse.json({ error: "Missing product." }, { status: 400 });
  const amountCents = Math.max(0, Math.min(100_000_000, Math.floor(Number(body.amountCents ?? 0))));

  const promo = await checkPromo(body.code, body.productId);
  if (!promo.ok) return NextResponse.json({ error: promo.error }, { status: 400 });

  return NextResponse.json({ ok: true, code: promo.code, discountCents: promo.discountCents(amountCents) });
}

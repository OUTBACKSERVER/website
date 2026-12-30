import { prisma } from "@/lib/prisma";

export type PromoCheck =
  | { ok: true; code: string; discountCents: (amountCents: number) => number }
  | { ok: false; error: string };

/**
 * Validate a promo code for a product. Returns a discount function that maps
 * an order amount (cents) to the discount (cents). Whichever is larger wins:
 * percentOff or amountOffCents.
 */
export async function checkPromo(rawCode: unknown, productId: string): Promise<PromoCheck> {
  const code = typeof rawCode === "string" ? rawCode.trim().toUpperCase() : "";
  if (!code) return { ok: false, error: "Missing promo code." };
  if (code.length > 40 || !/^[A-Z0-9_-]+$/.test(code)) return { ok: false, error: "Invalid promo code." };

  const promo = await prisma.promoCode.findUnique({ where: { code } });
  if (!promo || !promo.active) return { ok: false, error: "Promo code not found." };
  if (promo.expiresAt && promo.expiresAt.getTime() < Date.now()) return { ok: false, error: "Promo code has expired." };
  if (promo.maxUses > 0 && promo.uses >= promo.maxUses) return { ok: false, error: "Promo code has been fully used." };
  if (promo.productIds.length > 0 && !promo.productIds.includes(productId)) {
    return { ok: false, error: "Promo code doesn't apply to this plan." };
  }

  const percent = Math.min(100, Math.max(0, promo.percentOff));
  const amount = Math.max(0, promo.amountOffCents);
  return {
    ok: true,
    code: promo.code,
    discountCents: (amountCents: number) => {
      const pct = Math.round((amountCents * percent) / 100);
      return Math.min(amountCents, Math.max(pct, amount));
    },
  };
}

/** Record a redemption. Fire-and-forget safe — call after a successful order. */
export async function redeemPromo(code: string) {
  await prisma.promoCode.update({ where: { code }, data: { uses: { increment: 1 } } }).catch(() => {});
}

export const instant = false;

import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PromoManager } from "@/components/promo-manager";

export const metadata = { title: "Promo codes" };

export default async function PromoCodesPage() {
  await requireAdmin();
  const [promos, products] = await Promise.all([
    prisma.promoCode.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.product.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, type: true } }),
  ]);

  return (
    <div>
      <main className="mx-auto max-w-4xl px-4 py-2">
        <h1 className="text-3xl font-bold">Promo codes</h1>
        <p className="mt-2 text-muted">
          Discount codes customers enter at checkout. Scope a code to specific plans by ticking them below —
          leave all unticked to make it work on everything.
        </p>
        <PromoManager
          products={products}
          promos={promos.map((p) => ({
            id: p.id,
            code: p.code,
            percentOff: p.percentOff,
            amountOffCents: p.amountOffCents,
            maxUses: p.maxUses,
            uses: p.uses,
            expiresAt: p.expiresAt?.toISOString() ?? null,
            active: p.active,
            productIds: p.productIds,
          }))}
        />
      </main>
    </div>
  );
}

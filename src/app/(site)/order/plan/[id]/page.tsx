export const instant = false;

import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getPlanRegions } from "@/lib/regions";
import { getPlanOs } from "@/lib/os";
import { PlanOrderWizard } from "@/components/plan-order-wizard";
import { BILLING_PERIODS, mergePricing, mergeLimits } from "@/lib/order";
import { getCheckoutEnabled } from "@/lib/settings";
import { getRates } from "@/lib/currency";
import { paypalEnabled } from "@/lib/paypal";
import { ArrowLeft } from "lucide-react";

export default async function PlanOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser();
  const checkoutEnabled = await getCheckoutEnabled();

  const product = await prisma.product.findUnique({ where: { id } });
  if (!product || !product.active || product.outOfStock || (product.type !== "vps" && product.type !== "dedicated")) notFound();

  const [discountRows, rates] = await Promise.all([
    prisma.setting.findMany({ where: { key: { startsWith: "billing.discount." } } }),
    getRates(),
  ]);

  // Plans can be restricted to specific regions — empty means all regions of that type.
  const allRegions = await getPlanRegions(product.type === "vps" ? "vps" : "dedicated");
  const allowed = product.regions.length > 0 ? product.regions : allRegions;
  const regions = allowed.map((r) => ({ value: r, label: r }));
  const oses = await getPlanOs(product.type === "vps" ? "vps" : "dedicated");

  const discounts = Object.fromEntries(
    discountRows.map((r) => [r.key.replace("billing.discount.", ""), parseFloat(r.value) || 0]),
  );
  const periods = BILLING_PERIODS.map((p) => ({
    key: p.key,
    label: p.label,
    months: p.months,
    discountPct: discounts[p.key] ?? 0,
  }));

  return (
    <div>
      <main className="mx-auto max-w-4xl px-4 py-2">
        <Link href="/dedicated" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Dedicated Servers & VPS
        </Link>
        <div className="mt-4">
          <h1 className="text-3xl font-bold">{product.name}</h1>
          {product.description && <p className="mt-2 text-muted">{product.description}</p>}
        </div>
        {!checkoutEnabled ? (
          <div className="mt-10 rounded-2xl border border-border bg-card p-10 text-center text-muted">
            Checkout is currently disabled — please check back later.
          </div>
        ) : (
        <PlanOrderWizard
          productId={product.id}
          planName={product.name}
          planType={product.type}
          priceCents={product.priceCents}
          memoryMb={product.memoryMb}
          cpuPercent={product.cpuPercent}
          diskMb={product.diskMb}
          regions={regions}
          oses={oses}
          periods={periods}
          pricing={mergePricing(product.extrasPricing)}
          limits={mergeLimits(product.extrasPricing)}
          rates={rates}
          paypalEnabled={paypalEnabled()}
        />
        )}
      </main>
    </div>
  );
}

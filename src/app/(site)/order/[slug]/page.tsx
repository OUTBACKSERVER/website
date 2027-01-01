export const instant = false;

import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { OrderWizard } from "@/components/order-wizard";
import { BILLING_PERIODS } from "@/lib/order";
import { getCheckoutEnabled } from "@/lib/settings";
import { getRates } from "@/lib/currency";
import { paypalEnabled } from "@/lib/paypal";
import { ArrowLeft } from "lucide-react";

const STALE_MS = 90_000;

export default async function OrderPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await requireUser();
  const checkoutEnabled = await getCheckoutEnabled();

  const [game, nodes, discountRows, rates] = await Promise.all([
    prisma.game.findUnique({
      where: { slug },
      include: {
        steps: { orderBy: { sortOrder: "asc" } },
        versions: { where: { active: true }, orderBy: { sortOrder: "asc" } },
        plans: {
          where: { active: true, product: { active: true, outOfStock: false } },
          orderBy: { sortOrder: "asc" },
          include: { product: true },
        },
      },
    }),
    prisma.node.findMany({ where: { maintenance: false }, orderBy: [{ region: "asc" }, { name: "asc" }] }),
    prisma.setting.findMany({ where: { key: { startsWith: "billing.discount." } } }),
    getRates(),
  ]);
  if (!game || !game.active) notFound();

  const discounts = Object.fromEntries(
    discountRows.map((r) => [r.key.replace("billing.discount.", ""), parseFloat(r.value) || 0]),
  );
  const now = Date.now();
  const nodeData = nodes.map((n) => ({
    id: n.id,
    name: n.name,
    region: n.region || "Other",
    location: n.location,
    online: Boolean(n.lastSeenAt && now - n.lastSeenAt.getTime() < STALE_MS),
  }));

  const steps = game.steps.map((s) => ({
    id: s.id,
    key: s.key,
    title: s.title,
    helpText: s.helpText,
    type: s.type,
    required: s.required,
    sortOrder: s.sortOrder,
    options: s.options as never,
    validation: s.validation as never,
    dependsOn: s.dependsOn as never,
  }));

  const versions = game.versions.map((v) => ({ id: v.id, label: v.label, edition: v.edition }));

  const plans = game.plans.map((gp) => ({
    id: gp.id,
    productId: gp.productId,
    name: gp.product.name,
    description: gp.product.description,
    memoryMb: gp.product.memoryMb,
    cpuPercent: gp.product.cpuPercent,
    diskMb: gp.product.diskMb,
    maxServers: gp.product.maxServers,
    monthlyCents: gp.priceCents ?? gp.product.priceCents,
    popular: gp.popular,
    type: gp.product.type,
  }));

  const periods = BILLING_PERIODS.map((p) => ({
    key: p.key,
    label: p.label,
    months: p.months,
    discountPct: discounts[p.key] ?? 0,
  }));

  return (
    <div>
      <main className="mx-auto max-w-4xl px-4 py-2">
        <Link href="/games" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> All games
        </Link>
        <div className="mt-4">
          <h1 className="text-3xl font-bold">{game.name}</h1>
          {game.description && <p className="mt-2 text-muted">{game.description}</p>}
        </div>

        {!checkoutEnabled ? (
          <div className="mt-10 rounded-2xl border border-border bg-card p-10 text-center text-muted">
            Checkout is currently disabled — please check back later.
          </div>
        ) : plans.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-border bg-card p-10 text-center text-muted">
            This game isn't orderable yet — check back soon.
          </div>
        ) : (
          <OrderWizard
            gameSlug={game.slug}
            gameName={game.name}
            provisionable={Boolean(game.templateId)}
            steps={steps}
            versions={versions}
            plans={plans}
            nodes={nodeData}
            periods={periods}
            rates={rates}
            paypalEnabled={paypalEnabled()}
          />
        )}
      </main>
    </div>
  );
}

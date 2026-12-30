export const instant = false;

import Link from "next/link";
import { MapPin } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { DedicatedBrowser } from "@/components/dedicated-browser";

export const metadata = { title: "Dedicated Servers" };

export default async function DedicatedPage() {
  const products = await prisma.product.findMany({
    where: { active: true },
    orderBy: { priceCents: "asc" },
    include: { gamePlans: { where: { active: true }, include: { game: { select: { name: true, slug: true } } } } },
  });

  // Only standalone plans (not assigned to games) are sold here — game plans
  // are ordered through /games. VPS and Dedicated are configured on their own
  // order page (name, OS, IPs, region, add-ons).
  const standalone = products.filter((p) => p.gamePlans.length === 0);

  const plans = standalone.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    priceCents: p.priceCents,
    currency: p.currency,
    interval: p.interval,
    memoryMb: p.memoryMb,
    cpuPercent: p.cpuPercent,
    diskMb: p.diskMb,
    maxServers: p.maxServers,
    cpuCores: p.cpuCores,
    cpuThreads: p.cpuThreads,
    bandwidth: p.bandwidth,
    regions: p.regions,
    type: p.type,
    outOfStock: p.outOfStock,
  }));

  return (
    <div>
      <main className="mx-auto max-w-6xl px-4 py-2">
        <h1 className="text-3xl font-bold">Dedicated Servers & VPS</h1>
        <p className="mt-2 text-muted">Bare-metal-style dedicated servers and virtual private servers — pick a plan and configure your server: name, OS, IPs, region and add-ons.</p>
        <div className="mt-4 flex items-start gap-3 rounded-2xl border border-accent/30 bg-accent/5 p-4 text-sm">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <p className="text-muted">
            <span className="font-medium text-foreground">Want more regions?</span>{" "}
            We're always looking to expand into new locations for VPS and Dedicated Servers. Every donation helps
            fund new nodes and regions — <Link href="/donate" className="text-accent hover:underline">chip in here</Link>.
          </p>
        </div>
        <DedicatedBrowser plans={plans} />
      </main>
    </div>
  );
}

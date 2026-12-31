export const instant = false;

import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { Package, Gamepad2, ListOrdered, MapPin, MonitorCog, Settings, ArrowRight, TicketPercent } from "lucide-react";

export default async function AdminHubPage() {
  await requireAdmin();
  const [productCount, gameCount, orderCount] = await Promise.all([
    prisma.product.count({ where: { active: true } }),
    prisma.game.count({ where: { active: true } }),
    prisma.order.count(),
  ]);

  const sections = [
    {
      href: "/admin/products",
      icon: Package,
      title: "Shop plans",
      desc: "Create and edit the hosting plans (RAM, CPU, disk, price) customers can buy.",
      stat: `${productCount} active plan${productCount === 1 ? "" : "s"}`,
    },
    {
      href: "/admin/games",
      icon: Gamepad2,
      title: "Game ordering",
      desc: "Add games, their config questions, versions, per-game plan pricing and billing discounts.",
      stat: `${gameCount} game${gameCount === 1 ? "" : "s"}`,
    },
    {
      href: "/admin/regions",
      icon: MapPin,
      title: "Regions",
      desc: "Location lists customers pick from when ordering VPS and Dedicated Servers.",
      stat: "VPS & dedicated",
    },
    {
      href: "/admin/operating-systems",
      icon: MonitorCog,
      title: "Operating systems",
      desc: "The OS options customers pick from when ordering VPS and Dedicated Servers.",
      stat: "VPS & dedicated",
    },
    {
      href: "/admin/promo-codes",
      icon: TicketPercent,
      title: "Promo codes",
      desc: "Discount codes customers enter at checkout — scope them to specific plans or leave them store-wide.",
      stat: "Discounts",
    },
    {
      href: "/admin/settings",
      icon: Settings,
      title: "Settings",
      desc: "Store-wide options — dev mode, free testing and unlimited credits.",
      stat: "Dev tools",
    },
  ];

  return (
    <div>
      <main className="mx-auto max-w-4xl px-4 py-2">
        <h1 className="text-3xl font-bold">Admin</h1>
        <p className="mt-2 text-muted">Manage the store — plans, games and ordering. {orderCount} order{orderCount === 1 ? "" : "s"} placed so far.</p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {sections.map((s) => (
            <Link
              key={s.href}
              href={s.href}
              className="group rounded-2xl border border-border bg-card p-6 transition hover:border-accent/50"
            >
              <div className="flex items-center justify-between">
                <s.icon className="h-6 w-6 text-accent" />
                <ArrowRight className="h-4 w-4 text-muted transition group-hover:translate-x-1 group-hover:text-accent" />
              </div>
              <h2 className="mt-3 font-semibold">{s.title}</h2>
              <p className="mt-1 text-sm text-muted">{s.desc}</p>
              <p className="mt-3 text-xs font-medium text-accent">{s.stat}</p>
            </Link>
          ))}
        </div>

        <div className="mt-8 rounded-2xl border border-border bg-card p-6">
          <div className="flex items-center gap-2 font-semibold"><ListOrdered className="h-5 w-5 text-accent" /> Orders & provisioning</div>
          <p className="mt-1 text-sm text-muted">
            Order fulfilment lives in the customer panel — paid orders provision automatically, and you can retry failures at{" "}
            <a href={`${process.env.NEXT_PUBLIC_PANEL_URL ?? "http://localhost:40001"}/admin/orders`} className="text-accent hover:underline" target="_blank">
              Panel → Admin → Orders
            </a>
            . Billing, credits and subscriptions are under Panel → Admin → Billing.
          </p>
        </div>
      </main>
    </div>
  );
}

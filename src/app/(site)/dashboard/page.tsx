export const instant = false;

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { logout } from "@/lib/actions";
import { isDevMode } from "@/lib/dev";
import { btnPrimary } from "@/components/ui";


const statusLabel: Record<string, string> = {
  pending_payment: "Awaiting payment",
  active: "Active",
  cancelled: "Cancelled",
  past_due: "Past due",
};

export default async function DashboardPage() {
  const user = await requireUser();
  const [subscriptions, payments, creditTx, orders, devMode] = await Promise.all([
    prisma.subscription.findMany({ where: { userId: user.id }, include: { product: true }, orderBy: { createdAt: "desc" } }),
    prisma.payment.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.creditTransaction.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.order.findMany({
      where: { userId: user.id },
      include: { game: { select: { name: true, slug: true } }, product: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    isDevMode(),
  ]);

  return (
    <div>
      <main className="mx-auto max-w-4xl px-4 py-2">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">{user.username}</h1>
            <p className="text-sm text-muted">{user.email} · {user.role.toLowerCase()}</p>
          </div>
          <form action={logout}>
            <button className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-border/40">Sign out</button>
          </form>
        </div>

        <section className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">Subscriptions</h2>
          {subscriptions.length === 0 ? (
            <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted">
              No subscriptions yet — <a href="/games" className="text-accent hover:underline">order a game server</a>.
            </p>
          ) : (
            <ul className="space-y-3">
              {subscriptions.map((s) => (
                <li key={s.id} className="flex items-center justify-between rounded-xl border border-border bg-card px-5 py-4">
                  <div>
                    <div className="font-medium">{s.product.name}</div>
                    <div className="text-xs text-muted">{s.product.memoryMb / 1024}GB RAM · {s.product.cpuPercent}% CPU · {s.product.diskMb / 1024}GB disk</div>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${s.status === "active" ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-amber-500/15 text-amber-600 dark:text-amber-400"}`}>
                    {statusLabel[s.status] ?? s.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-8">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Credits</h2>
            <span className="rounded-full bg-accent/15 px-3 py-1 text-sm font-semibold text-accent">
              {devMode ? "Unlimited (dev mode)" : `$${(user.creditsCents / 100).toFixed(2)}`}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted">{devMode ? "Dev mode is on — checkout is free for everyone." : "Credits are applied automatically at checkout when they cover the full price."}</p>
          {creditTx.length > 0 && (
            <ul className="mt-3 space-y-2">
              {creditTx.map((t) => (
                <li key={t.id} className="flex items-center justify-between rounded-xl border border-border bg-card px-5 py-3 text-sm">
                  <span className="text-muted">{t.reason || "Credit"}</span>
                  <span className={t.amountCents >= 0 ? "font-medium text-emerald-600 dark:text-emerald-400" : "font-medium text-red-500"}>
                    {t.amountCents >= 0 ? "+" : ""}${(t.amountCents / 100).toFixed(2)}
                  </span>
                  <span className="text-xs text-muted">{new Date(t.createdAt).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">Server orders</h2>
          {orders.length === 0 ? (
            <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted">
              No orders yet — <a href="/games" className="text-accent hover:underline">choose a game</a> to get started.
            </p>
          ) : (
            <ul className="space-y-3">
              {orders.map((o) => (
                <li key={o.id} className="flex items-center justify-between rounded-xl border border-border bg-card px-5 py-4">
                  <div>
                    <div className="font-medium">{o.name || o.game?.name || "Server"}</div>
                    <div className="text-xs text-muted">
                      {o.game?.name ?? "Dedicated/VPS"} · {o.product.name} · ${(o.totalCents / 100).toFixed(2)} · {new Date(o.createdAt).toLocaleDateString()}
                      {o.error && <span className="ml-1 text-red-500">· {o.error}</span>}
                    </div>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                    o.status === "PROVISIONED" ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : o.status === "FAILED" ? "bg-red-500/15 text-red-600 dark:text-red-400"
                    : o.status === "PENDING_PAYMENT" ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                    : "bg-border/60 text-muted"
                  }`}>
                    {o.status === "PENDING_PAYMENT" ? "Awaiting payment" : o.status === "PROVISIONED" ? "Active" : o.status.toLowerCase().replace("_", " ")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">Payments</h2>
          {payments.length === 0 ? (
            <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted">No payments yet.</p>
          ) : (
            <ul className="space-y-2">
              {payments.map((p) => (
                <li key={p.id} className="flex items-center justify-between rounded-xl border border-border bg-card px-5 py-3 text-sm">
                  <span>{p.memo ? <span className="mr-2 text-muted">{p.memo}</span> : null}${(p.amountCents / 100).toFixed(2)} {p.currency}</span>
                  <span className="text-xs text-muted">{p.provider} · {p.status}</span>
                  <span className="text-xs text-muted">{new Date(p.createdAt).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="mt-8">
          <a href={`${process.env.NEXT_PUBLIC_PANEL_URL ?? "http://localhost:3000"}/dashboard`} className={btnPrimary}>
            Open control panel
          </a>
        </div>
      </main>
    </div>
  );
}

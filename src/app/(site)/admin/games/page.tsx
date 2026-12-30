export const instant = false;

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { GameForm, DiscountForm, GameRow } from "@/components/admin-game-forms";

export default async function AdminGamesPage() {
  await requireAdmin();
  const [games, templates, discountRows] = await Promise.all([
    prisma.game.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { plans: true, versions: true, steps: true } } },
    }),
    prisma.serverTemplate.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.setting.findMany({ where: { key: { startsWith: "billing.discount." } } }),
  ]);
  const discounts = Object.fromEntries(discountRows.map((r) => [r.key.replace("billing.discount.", ""), parseFloat(r.value) || 0]));

  return (
    <div>
      <main className="mx-auto max-w-6xl px-4 py-2">
        <h1 className="text-2xl font-bold">Game ordering</h1>
        <p className="mt-1 text-sm text-muted">Manage the games customers can order, their config questions, versions and plans.</p>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
          <section>
            <h2 className="mb-3 text-lg font-semibold">Games ({games.length})</h2>
            {games.length === 0 ? (
              <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted">No games yet — create one on the right.</p>
            ) : (
              <ul className="space-y-3">
                {games.map((g) => (
                  <GameRow
                    key={g.id}
                    templates={templates}
                    game={{
                      id: g.id, name: g.name, slug: g.slug, description: g.description,
                      coverImage: g.coverImage, templateId: g.templateId, featured: g.featured,
                      active: g.active, sortOrder: g.sortOrder,
                    }}
                  />
                ))}
              </ul>
            )}
          </section>

          <aside className="space-y-8">
            <div>
              <h2 className="mb-3 text-lg font-semibold">New game</h2>
              <GameForm templates={templates} />
            </div>
            <div>
              <h2 className="mb-1 text-lg font-semibold">Billing discounts</h2>
              <p className="mb-3 text-xs text-muted">Percentage off for longer billing periods, applied at checkout.</p>
              <DiscountForm values={discounts} />
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

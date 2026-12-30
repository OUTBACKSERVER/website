export const instant = false;

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { ProductForm } from "@/components/product-form";
import { ProductRow } from "@/components/product-row";
import { getPlanRegions } from "@/lib/regions";


export default async function AdminProductsPage() {
  await requireAdmin();
  const [products, regions] = await Promise.all([
    prisma.product.findMany({
      orderBy: { priceCents: "asc" },
      include: { gamePlans: { where: { active: true }, include: { game: { select: { id: true, name: true } } } } },
    }),
    Promise.all([getPlanRegions("vps"), getPlanRegions("dedicated")]),
  ]);
  const regionOptions = { vps: regions[0], dedicated: regions[1] };

  return (
    <div>
      <main className="mx-auto max-w-5xl px-4 py-2">
        <h1 className="text-2xl font-bold">Shop plans</h1>
        <p className="mt-1 text-sm text-muted">Create and edit the plans customers see in the shop.</p>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          <section>
            <h2 className="mb-3 text-lg font-semibold">Existing plans</h2>
            {products.length === 0 ? (
              <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted">No plans yet — create one on the right.</p>
            ) : (
              <ul className="space-y-3">
                {products.map((p) => (
                  <ProductRow key={p.id} product={p} regions={regionOptions} />
                ))}
              </ul>
            )}
          </section>
          <aside>
            <h2 className="mb-3 text-lg font-semibold">New plan</h2>
            <ProductForm regions={regionOptions} />
          </aside>
        </div>
      </main>
    </div>
  );
}

export const instant = false;

import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { GameForm, GameDeleteButton, VersionForm, VersionDelete, StepForm, StepDelete, PlanAssignForm, PlanRowActions } from "@/components/admin-game-forms";
import { ArrowLeft } from "lucide-react";

export default async function AdminGamePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [game, templates, products, allPlans] = await Promise.all([
    prisma.game.findUnique({
      where: { id },
      include: {
        versions: { orderBy: [{ sortOrder: "asc" }, { label: "asc" }] },
        steps: { orderBy: { sortOrder: "asc" } },
        plans: { orderBy: { sortOrder: "asc" }, include: { product: true } },
      },
    }),
    prisma.serverTemplate.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.product.findMany({ where: { active: true }, orderBy: { priceCents: "asc" }, select: { id: true, name: true, priceCents: true } }),
    prisma.product.findMany({ select: { id: true } }),
  ]);
  if (!game) notFound();
  void allPlans;

  const stepKeys = game.steps.map((s) => s.key);

  return (
    <div>
      <main className="mx-auto max-w-6xl px-4 py-2">
        <Link href="/admin/games" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Game ordering
        </Link>
        <div className="mt-4 flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold">{game.name}</h1>
            <p className="text-sm text-muted">/{game.slug} · <Link href={`/order/${game.slug}`} className="text-accent hover:underline" target="_blank">preview order page</Link></p>
          </div>
          <GameDeleteButton gameId={game.id} />
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <section>
            <h2 className="mb-3 text-lg font-semibold">Game settings</h2>
            <GameForm templates={templates} game={game} />
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold">Versions ({game.versions.length})</h2>
            <ul className="mb-3 space-y-2">
              {game.versions.map((v) => (
                <li key={v.id} className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-2 text-sm">
                  <span>{v.label} {v.edition && <span className="text-xs text-muted">· {v.edition}</span>} {!v.active && <span className="ml-2 text-[10px] text-muted">disabled</span>}</span>
                  <span className="flex items-center gap-2">
                    <span className="text-xs text-muted">#{v.sortOrder}</span>
                    <VersionDelete versionId={v.id} gameId={game.id} />
                  </span>
                </li>
              ))}
              {game.versions.length === 0 && <li className="text-sm text-muted">No versions — add some below.</li>}
            </ul>
            <VersionForm gameId={game.id} />
          </section>
        </div>

        <section className="mt-10">
          <h2 className="mb-1 text-lg font-semibold">Configuration steps ({game.steps.length})</h2>
          <p className="mb-4 text-xs text-muted">
            These questions appear in order during checkout. Type “version” pulls from the versions above (filtered by an “edition” answer). Options use <code>value|Label|Description</code> per line.
          </p>
          <div className="space-y-3">
            {game.steps.map((s) => (
              <details key={s.id} className="rounded-xl border border-border bg-card">
                <summary className="cursor-pointer px-4 py-3 text-sm">
                  <span className="font-medium">{s.sortOrder}. {s.title}</span>
                  <span className="ml-2 text-xs text-muted">{s.type}{s.required ? "" : " · optional"}{Object.keys(s.dependsOn as object).length ? " · conditional" : ""}</span>
                </summary>
                <div className="border-t border-border p-4">
                  <StepForm
                    gameId={game.id}
                    stepKeys={stepKeys.filter((k) => k !== s.key)}
                    step={{
                      id: s.id, key: s.key, title: s.title, helpText: s.helpText, type: s.type,
                      required: s.required, sortOrder: s.sortOrder,
                      optionsText: ((s.options as { value: string; label: string; description?: string; when?: unknown }[]) ?? [])
                        .map((o) => `${o.value}|${o.label}${o.description ? `|${o.description}` : ""}`).join("\n"),
                      minLength: (s.validation as { minLength?: number })?.minLength ?? 0,
                      maxLength: (s.validation as { maxLength?: number })?.maxLength ?? 0,
                      pattern: (s.validation as { pattern?: string })?.pattern ?? "",
                      patternMessage: (s.validation as { patternMessage?: string })?.patternMessage ?? "",
                      dependsStepKey: (s.dependsOn as { stepKey?: string })?.stepKey ?? "",
                      dependsEquals: (s.dependsOn as { equals?: string })?.equals ?? "",
                    }}
                  />
                  <div className="mt-2"><StepDelete stepId={s.id} gameId={game.id} /></div>
                </div>
              </details>
            ))}
          </div>
          <div className="mt-4">
            <StepForm gameId={game.id} stepKeys={stepKeys} />
          </div>
        </section>

        <section className="mt-10">
          <h2 className="mb-1 text-lg font-semibold">Plans for this game ({game.plans.length})</h2>
          <p className="mb-4 text-xs text-muted">Plans come from Shop plans — assign them here, optionally with a game-specific price.</p>
          <ul className="mb-4 space-y-2">
            {game.plans.map((gp) => (
              <li key={gp.id} className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-2.5 text-sm">
                <span>
                  {gp.product.name}
                  <span className="ml-2 text-xs text-muted">
                    {gp.priceCents != null ? `$${(gp.priceCents / 100).toFixed(2)}/mo (override)` : `$${(gp.product.priceCents / 100).toFixed(2)}/mo`}
                    {" · "}{gp.product.memoryMb / 1024}GB · {gp.product.cpuPercent}% CPU · {gp.product.diskMb / 1024}GB
                  </span>
                  {gp.popular && <span className="ml-2 rounded bg-accent/15 px-1.5 py-0.5 text-[10px] text-accent">popular</span>}
                  {!gp.active && <span className="ml-2 text-[10px] text-muted">disabled</span>}
                </span>
                <PlanRowActions gamePlanId={gp.id} gameId={game.id} active={gp.active} />
              </li>
            ))}
            {game.plans.length === 0 && <li className="text-sm text-muted">No plans assigned — customers can't order this game yet.</li>}
          </ul>
          <PlanAssignForm
            gameId={game.id}
            products={products}
            existingProductIds={game.plans.map((gp) => gp.productId)}
          />
        </section>
      </main>
    </div>
  );
}

"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  saveGame, deleteGame, saveVersion, deleteVersion, saveStep, deleteStep,
  saveGamePlan, setGamePlanActive, deleteGamePlan, saveBillingDiscounts,
  type ActionResult,
} from "@/lib/actions/games";
import { inputClass, btnPrimary } from "@/components/ui";

function Err({ state }: { state: ActionResult | null }) {
  return state?.error ? <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">{state.error}</div> : null;
}

export function GameForm({ templates, game }: {
  templates: { id: string; name: string }[];
  game?: { id: string; name: string; slug: string; description: string; coverImage: string; templateId: string | null; featured: boolean; active: boolean; sortOrder: number };
}) {
  const [state, formAction, pending] = useActionState<ActionResult | null, FormData>(saveGame, null);
  return (
    <form action={formAction} className="space-y-3 rounded-2xl border border-border bg-card p-5">
      {game && <input type="hidden" name="id" value={game.id} />}
      <input name="name" required defaultValue={game?.name} placeholder="Game name (e.g. Minecraft Java Edition)" className={inputClass} />
      {!game && <input name="slug" placeholder="Slug (auto from name)" className={inputClass} />}
      <input name="description" defaultValue={game?.description} placeholder="Short description" className={inputClass} />
      <input name="coverImage" defaultValue={game?.coverImage} placeholder="Cover image URL (optional)" className={inputClass} />
      <select name="templateId" defaultValue={game?.templateId ?? ""} className={inputClass}>
        <option value="">No provisioning template</option>
        {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
      <div className="grid grid-cols-2 gap-3">
        <input name="sortOrder" type="number" min={0} defaultValue={game?.sortOrder ?? 0} placeholder="Sort order" className={inputClass} />
      </div>
      <div className="flex gap-4 text-sm text-muted">
        <label className="flex items-center gap-2"><input type="checkbox" name="featured" defaultChecked={game?.featured} className="accent-primary" /> Featured</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={game?.active ?? true} className="accent-primary" /> Active</label>
      </div>
      <Err state={state} />
      <button disabled={pending} className={`${btnPrimary} w-full`}>{pending ? "Saving…" : game ? "Save game" : "Create game"}</button>
    </form>
  );
}

export function GameDeleteButton({ gameId }: { gameId: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      disabled={pending}
      onClick={() => { if (confirm("Delete this game and all its config? Existing orders are kept.")) start(async () => { await deleteGame(gameId); router.refresh(); }); }}
      className="rounded-lg border border-red-500/30 px-3 py-1.5 text-xs text-red-600 hover:bg-red-500/10 dark:text-red-400"
    >
      {pending ? "Deleting…" : "Delete game"}
    </button>
  );
}

export function VersionForm({ gameId, version }: {
  gameId: string;
  version?: { id: string; label: string; edition: string; active: boolean; sortOrder: number };
}) {
  const [state, formAction, pending] = useActionState<ActionResult | null, FormData>(saveVersion, null);
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      {version && <input type="hidden" name="id" value={version.id} />}
      <input type="hidden" name="gameId" value={gameId} />
      <label className="text-xs text-muted">Version<input name="label" required defaultValue={version?.label} placeholder="1.21.4" className={`${inputClass} mt-1 w-28`} /></label>
      <label className="text-xs text-muted">Edition<input name="edition" defaultValue={version?.edition} placeholder="java / bedrock / blank" className={`${inputClass} mt-1 w-32`} /></label>
      <label className="text-xs text-muted">Order<input name="sortOrder" type="number" min={0} defaultValue={version?.sortOrder ?? 0} className={`${inputClass} mt-1 w-20`} /></label>
      <label className="flex items-center gap-1.5 pb-2 text-xs text-muted"><input type="checkbox" name="active" defaultChecked={version?.active ?? true} className="accent-primary" /> Active</label>
      <Err state={state} />
      <button disabled={pending} className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-primary-foreground">{version ? "Save" : "Add"}</button>
    </form>
  );
}

export function RowDelete({ action, id, gameId, label }: { action: (a: string, b: string) => Promise<ActionResult>; id: string; gameId: string; label: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      disabled={pending}
      onClick={() => start(async () => { await action(id, gameId); router.refresh(); })}
      className="rounded px-2 py-1 text-xs text-red-500 hover:bg-red-500/10"
      title={`Delete ${label}`}
    >
      ✕
    </button>
  );
}

export function VersionDelete({ versionId, gameId }: { versionId: string; gameId: string }) {
  return <RowDelete action={deleteVersion} id={versionId} gameId={gameId} label="version" />;
}

export function StepDelete({ stepId, gameId }: { stepId: string; gameId: string }) {
  return <RowDelete action={deleteStep} id={stepId} gameId={gameId} label="step" />;
}

export function StepForm({ gameId, step, stepKeys }: {
  gameId: string;
  stepKeys: string[];
  step?: {
    id: string; key: string; title: string; helpText: string; type: string; required: boolean;
    sortOrder: number; optionsText: string; minLength: number; maxLength: number;
    pattern: string; patternMessage: string; dependsStepKey: string; dependsEquals: string;
  };
}) {
  const [state, formAction, pending] = useActionState<ActionResult | null, FormData>(saveStep, null);
  return (
    <form action={formAction} className="space-y-3 rounded-xl border border-border bg-background/50 p-4">
      {step && <input type="hidden" name="id" value={step.id} />}
      <input type="hidden" name="gameId" value={gameId} />
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="text-xs text-muted">Key<input name="key" required defaultValue={step?.key} placeholder="server-name" className={`${inputClass} mt-1`} /></label>
        <label className="text-xs text-muted sm:col-span-2">Title<input name="title" required defaultValue={step?.title} placeholder="What would you like to name your server?" className={`${inputClass} mt-1`} /></label>
      </div>
      <label className="block text-xs text-muted">Help text<input name="helpText" defaultValue={step?.helpText} className={`${inputClass} mt-1`} /></label>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="text-xs text-muted">Type
          <select name="type" defaultValue={step?.type ?? "text"} className={`${inputClass} mt-1`}>
            <option value="text">Text input</option>
            <option value="select">Dropdown / cards</option>
            <option value="version">Game versions (dynamic)</option>
          </select>
        </label>
        <label className="text-xs text-muted">Sort order<input name="sortOrder" type="number" min={0} defaultValue={step?.sortOrder ?? 0} className={`${inputClass} mt-1`} /></label>
        <label className="flex items-center gap-2 pb-2 text-xs text-muted"><input type="checkbox" name="required" defaultChecked={step?.required ?? true} className="accent-primary" /> Required</label>
      </div>
      <label className="block text-xs text-muted">Options — one per line: <code>value|Label|Description</code> (select only)
        <textarea name="optionsText" rows={4} defaultValue={step?.optionsText} placeholder={"java|Java Edition|PC/Mac/Linux\nbedrock|Bedrock Edition|Consoles & mobile"} className={`${inputClass} mt-1 font-mono text-xs`} />
      </label>
      <div className="grid gap-2 sm:grid-cols-4">
        <label className="text-xs text-muted">Min length<input name="minLength" type="number" min={0} defaultValue={step?.minLength || ""} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs text-muted">Max length<input name="maxLength" type="number" min={1} defaultValue={step?.maxLength || ""} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs text-muted sm:col-span-2">Regex pattern<input name="pattern" defaultValue={step?.pattern} placeholder="^[A-Za-z0-9 _-]+$" className={`${inputClass} mt-1 font-mono text-xs`} /></label>
      </div>
      <label className="block text-xs text-muted">Pattern error message<input name="patternMessage" defaultValue={step?.patternMessage} className={`${inputClass} mt-1`} /></label>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-xs text-muted">Show only when step…
          <select name="dependsStepKey" defaultValue={step?.dependsStepKey ?? ""} className={`${inputClass} mt-1`}>
            <option value="">Always show</option>
            {stepKeys.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
        </label>
        <label className="text-xs text-muted">…equals value<input name="dependsEquals" defaultValue={step?.dependsEquals} placeholder="java" className={`${inputClass} mt-1`} /></label>
      </div>
      <Err state={state} />
      <button disabled={pending} className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-primary-foreground">{step ? "Save step" : "Add step"}</button>
    </form>
  );
}

export function PlanAssignForm({ gameId, products, existingProductIds }: {
  gameId: string;
  products: { id: string; name: string; priceCents: number }[];
  existingProductIds: string[];
}) {
  const [state, formAction, pending] = useActionState<ActionResult | null, FormData>(saveGamePlan, null);
  const available = products.filter((p) => !existingProductIds.includes(p.id));
  if (available.length === 0) return <p className="text-xs text-muted">All active plans are already assigned to this game.</p>;
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="gameId" value={gameId} />
      <label className="text-xs text-muted">Plan
        <select name="productId" required className={`${inputClass} mt-1 w-40`}>
          {available.map((p) => <option key={p.id} value={p.id}>{p.name} (${(p.priceCents / 100).toFixed(2)})</option>)}
        </select>
      </label>
      <label className="text-xs text-muted">Price override ($/mo, blank = plan price)
        <input name="priceDollars" type="number" step="0.01" min="0" placeholder="e.g. 5.99" className={`${inputClass} mt-1 w-36`} />
      </label>
      <label className="text-xs text-muted">Order<input name="sortOrder" type="number" min={0} defaultValue={0} className={`${inputClass} mt-1 w-20`} /></label>
      <label className="flex items-center gap-1.5 pb-2 text-xs text-muted"><input type="checkbox" name="popular" className="accent-primary" /> Popular</label>
      <Err state={state} />
      <button disabled={pending} className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-primary-foreground">{pending ? "…" : "Assign"}</button>
    </form>
  );
}

export function PlanRowActions({ gamePlanId, gameId, active }: { gamePlanId: string; gameId: string; active: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const run = (fn: () => Promise<unknown>) => start(async () => { await fn(); router.refresh(); });
  return (
    <span className="flex gap-1">
      <button disabled={pending} onClick={() => run(() => setGamePlanActive(gamePlanId, !active, gameId))} className="rounded bg-border/60 px-2 py-1 text-xs">
        {active ? "Disable" : "Enable"}
      </button>
      <button disabled={pending} onClick={() => run(() => deleteGamePlan(gamePlanId, gameId))} className="rounded px-2 py-1 text-xs text-red-500 hover:bg-red-500/10">✕</button>
    </span>
  );
}

export function DiscountForm({ values }: { values: Record<string, number> }) {
  const [state, formAction, pending] = useActionState<ActionResult | null, FormData>(saveBillingDiscounts, null);
  const periods = [
    { key: "month", label: "Monthly" },
    { key: "quarter", label: "Quarterly" },
    { key: "semiannual", label: "Semi-annual" },
    { key: "annual", label: "Annual" },
  ];
  return (
    <form action={formAction} className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {periods.map((p) => (
          <label key={p.key} className="text-xs text-muted">{p.label} discount %
            <input name={`discount_${p.key}`} type="number" min={0} max={90} step="0.5" defaultValue={values[p.key] ?? 0} className={`${inputClass} mt-1`} />
          </label>
        ))}
      </div>
      <Err state={state} />
      <button disabled={pending} className={btnPrimary}>{pending ? "Saving…" : "Save discounts"}</button>
    </form>
  );
}

export function GameRow({ game, templates }: {
  game: {
    id: string; name: string; slug: string; description: string; coverImage: string;
    templateId: string | null; featured: boolean; active: boolean; sortOrder: number;
  };
  templates: { id: string; name: string }[];
}) {
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <li className="rounded-xl border border-border bg-card px-5 py-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="font-medium">{game.name}</span>
          {!game.active && <span className="ml-2 rounded bg-border/60 px-1.5 py-0.5 text-[10px] text-muted">hidden</span>}
          {game.featured && <span className="ml-2 rounded bg-accent/15 px-1.5 py-0.5 text-[10px] text-accent">featured</span>}
          {!game.templateId && <span className="ml-2 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-600 dark:text-amber-400">no template</span>}
          <p className="truncate text-xs text-muted">/{game.slug}</p>
        </div>
        <span className="flex shrink-0 gap-1.5">
          <Link href={`/admin/games/${game.id}`} className="rounded-lg border border-border px-2.5 py-1 text-xs hover:bg-border/40">Manage</Link>
          <button onClick={() => setEditing((e) => !e)} className="rounded-lg border border-border px-2.5 py-1 text-xs hover:bg-border/40">
            {editing ? "Close" : "Edit"}
          </button>
          <button
            disabled={pending}
            onClick={() => { if (confirm(`Delete "${game.name}" and all its config? Existing orders are kept.`)) start(async () => { await deleteGame(game.id); }); }}
            className="rounded-lg border border-red-500/30 px-2.5 py-1 text-xs text-red-600 hover:bg-red-500/10 dark:text-red-400"
          >
            {pending ? "…" : "Delete"}
          </button>
        </span>
      </div>
      {editing && <div className="mt-4"><GameForm templates={templates} game={game} /></div>}
    </li>
  );
}

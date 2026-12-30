"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createPromo, setPromoActive, deletePromo } from "@/lib/actions/promo";
import { inputClass, btnPrimary } from "@/components/ui";

type Product = { id: string; name: string; type: string };

type Promo = {
  id: string;
  code: string;
  percentOff: number;
  amountOffCents: number;
  maxUses: number;
  uses: number;
  expiresAt: string | null;
  active: boolean;
  productIds: string[];
};

const fmtDiscount = (p: Promo) =>
  p.percentOff > 0 ? `${p.percentOff}% off` : `$${(p.amountOffCents / 100).toFixed(2)} off`;

export function PromoManager({ products, promos }: { products: Product[]; promos: Promo[] }) {
  const [state, formAction, pending] = useActionState(createPromo, null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pendingRow, startRow] = useTransition();
  const router = useRouter();

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  const nameOf = (id: string) => products.find((p) => p.id === id)?.name ?? id;

  return (
    <div className="mt-8 space-y-8">
      {/* Create form */}
      <form action={formAction} className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <input name="code" required placeholder="Code (e.g. LAUNCH20)" className={`${inputClass} uppercase`} />
          <div className="grid grid-cols-2 gap-3">
            <select name="kind" className={inputClass} defaultValue="percent">
              <option value="percent">% off</option>
              <option value="amount">$ off</option>
            </select>
            <input name="value" type="number" step="0.01" min="0" required placeholder="Value" className={inputClass} />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <input name="maxUses" type="number" min="0" placeholder="Max uses (0 = unlimited)" className={inputClass} />
          <input name="expiresAt" type="date" className={inputClass} />
        </div>

        <div>
          <p className="text-xs font-medium text-muted">Applies to plans — none selected = all plans</p>
          <div className="mt-2 grid max-h-40 gap-1.5 overflow-y-auto rounded-lg border border-border p-3 sm:grid-cols-2">
            {products.map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="productIds"
                  value={p.id}
                  checked={selected.has(p.id)}
                  onChange={() => toggle(p.id)}
                  className="accent-primary"
                />
                <span className="truncate">{p.name}</span>
                <span className="text-[10px] uppercase text-muted">{p.type}</span>
              </label>
            ))}
          </div>
        </div>

        {state?.error && <p className="text-sm text-red-500">{state.error}</p>}
        {state?.ok && <p className="text-sm text-emerald-600 dark:text-emerald-400">Promo code created.</p>}
        <button type="submit" disabled={pending} className={btnPrimary}>{pending ? "Creating…" : "Create promo code"}</button>
      </form>

      {/* Existing codes */}
      <div>
        <h2 className="text-lg font-semibold">Active & past codes</h2>
        {promos.length === 0 ? (
          <p className="mt-3 rounded-xl border border-border bg-card p-6 text-center text-sm text-muted">No promo codes yet.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {promos.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold">{p.code}</span>
                    <span className="rounded bg-border/60 px-1.5 py-0.5 text-[10px] text-muted">{fmtDiscount(p)}</span>
                    {!p.active && <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] text-red-500">disabled</span>}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {p.uses}{p.maxUses > 0 ? `/${p.maxUses}` : ""} uses
                    {p.expiresAt ? ` · expires ${new Date(p.expiresAt).toLocaleDateString()}` : " · no expiry"}
                    {" · "}
                    {p.productIds.length === 0 ? "all plans" : p.productIds.map(nameOf).join(", ")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => startRow(async () => { await setPromoActive(p.id, !p.active); router.refresh(); })}
                    disabled={pendingRow}
                    className="rounded-lg border border-border px-2.5 py-1 text-xs hover:bg-border/40"
                  >
                    {p.active ? "Disable" : "Enable"}
                  </button>
                  <button
                    onClick={() => { if (confirm(`Delete promo code ${p.code}?`)) startRow(async () => { await deletePromo(p.id); router.refresh(); }); }}
                    disabled={pendingRow}
                    className="rounded-lg border border-red-500/30 px-2.5 py-1 text-xs text-red-500 hover:bg-red-500/10"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

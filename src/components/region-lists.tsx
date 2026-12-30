"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addRegion, removeRegion, type RegionResult } from "@/lib/actions/regions";
import { inputClass } from "@/components/ui";
import type { RegionKind } from "@/lib/regions";

function RegionCard({ kind, title, regions }: { kind: RegionKind; title: string; regions: string[] }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const add = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    start(async () => {
      const fd = new FormData();
      fd.set("kind", kind);
      fd.set("name", trimmed);
      const r: RegionResult = await addRegion(null, fd);
      if (r.ok) { setName(""); setError(null); router.refresh(); }
      else setError(r.error ?? "Failed");
    });
  };

  const remove = (r: string) =>
    start(async () => { await removeRegion(kind, r); router.refresh(); });

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-0.5 text-xs text-muted">{regions.length} region{regions.length === 1 ? "" : "s"}</p>

      <div className="mt-3 flex flex-wrap gap-2">
        {regions.length === 0 && <span className="text-sm text-muted">No regions yet.</span>}
        {regions.map((r) => (
          <span key={r} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-sm">
            {r}
            <button onClick={() => remove(r)} disabled={pending} className="text-muted hover:text-red-500" title="Remove">✕</button>
          </span>
        ))}
      </div>

      <div className="mt-3 flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") add(); }}
          placeholder="e.g. Sydney, AU"
          maxLength={120}
          className={`${inputClass} flex-1`}
        />
        <button onClick={add} disabled={pending || !name.trim()} className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-40">
          Add
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
    </div>
  );
}

export function RegionLists({ vps, dedicated }: { vps: string[]; dedicated: string[] }) {
  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2">
      <RegionCard kind="vps" title="VPS regions" regions={vps} />
      <RegionCard kind="dedicated" title="Dedicated Server regions" regions={dedicated} />
    </div>
  );
}

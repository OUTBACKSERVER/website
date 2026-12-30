"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addOs, removeOs, type OsResult } from "@/lib/actions/os";
import { inputClass } from "@/components/ui";
import type { OsKind } from "@/lib/os";

function OsCard({ kind, title, oses }: { kind: OsKind; title: string; oses: string[] }) {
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
      const r: OsResult = await addOs(null, fd);
      if (r.ok) { setName(""); setError(null); router.refresh(); }
      else setError(r.error ?? "Failed");
    });
  };

  const remove = (o: string) =>
    start(async () => { await removeOs(kind, o); router.refresh(); });

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-0.5 text-xs text-muted">{oses.length} option{oses.length === 1 ? "" : "s"} — removing all restores the defaults</p>

      <div className="mt-3 flex flex-wrap gap-2">
        {oses.map((o) => (
          <span key={o} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-sm">
            {o}
            <button onClick={() => remove(o)} disabled={pending} className="text-muted hover:text-red-500" title="Remove">✕</button>
          </span>
        ))}
      </div>

      <div className="mt-3 flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") add(); }}
          placeholder="e.g. Ubuntu 22.04 LTS"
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

export function OsLists({ vps, dedicated }: { vps: string[]; dedicated: string[] }) {
  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2">
      <OsCard kind="vps" title="VPS operating systems" oses={vps} />
      <OsCard kind="dedicated" title="Dedicated Server operating systems" oses={dedicated} />
    </div>
  );
}

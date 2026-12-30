"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ProductForm } from "@/components/product-form";
import { deleteProduct } from "@/lib/actions";

const fmtSize = (mb: number) => {
  const gb = mb / 1024;
  return gb >= 1024 ? `${(gb / 1024).toFixed(gb % 1024 ? 1 : 0)} TB` : `${gb.toFixed(gb % 1 ? 1 : 0)} GB`;
};

export function ProductRow({ product, regions }: {
  product: {
    id: string; name: string; description: string; priceCents: number; currency: string;
    interval: string; memoryMb: number; cpuPercent: number; diskMb: number;
    maxServers: number; cpuCores: number; cpuThreads: number; bandwidth: string;
    regions: string[]; extrasPricing: unknown; type: string; active: boolean; outOfStock: boolean;
    gamePlans: { id: string; game: { id: string; name: string } }[];
  };
  regions: { vps: string[]; dedicated: string[] };
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const isGame = product.type === "game";
  const specLine = isGame
    ? `${product.memoryMb / 1024}GB RAM · ${product.cpuPercent}% CPU · ${product.diskMb / 1024}GB disk · ${product.maxServers} server${product.maxServers === 1 ? "" : "s"}`
    : [
        product.cpuCores ? `${product.cpuCores}c` : null,
        product.cpuThreads ? `${product.cpuThreads}t` : null,
        `${fmtSize(product.memoryMb)} RAM`,
        `${fmtSize(product.diskMb)} disk`,
        product.bandwidth || null,
      ].filter(Boolean).join(" · ");

  return (
    <li className="rounded-xl border border-border bg-card px-5 py-4">
      <div className="flex items-center justify-between">
        <div className="font-medium">
          {product.name} {!product.active && <span className="ml-2 rounded bg-border/60 px-1.5 py-0.5 text-[10px] text-muted">hidden</span>}
          {product.outOfStock && <span className="ml-2 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">out of stock</span>}
        </div>
        <div className="flex items-center gap-2">
          <div className="font-semibold">${(product.priceCents / 100).toFixed(2)}/{product.interval === "year" ? "yr" : "mo"}</div>
          <button onClick={() => { setEditing((e) => !e); setError(null); }} className="rounded-lg border border-border px-2.5 py-1 text-xs hover:bg-border/40">
            {editing ? "Close" : "Edit"}
          </button>
          <button
            disabled={pending}
            onClick={() => {
              if (!confirm(`Delete plan "${product.name}"?`)) return;
              start(async () => {
                const r = await deleteProduct(product.id);
                if (r?.error) setError(r.error);
                else router.refresh();
              });
            }}
            className="rounded-lg border border-red-500/30 px-2.5 py-1 text-xs text-red-600 hover:bg-red-500/10 dark:text-red-400"
          >
            {pending ? "…" : "Delete"}
          </button>
        </div>
      </div>
      <p className="mt-1 text-xs text-muted">
        {specLine}
        {" · "}{product.type === "dedicated" ? "Dedicated" : product.type === "game" ? "Game plan" : "VPS"}
        {product.description && ` · ${product.description}`}
      </p>
      {!isGame && product.regions.length > 0 && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] text-muted">Regions:</span>
          {product.regions.map((r) => (
            <span key={r} className="rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] font-medium text-sky-600 dark:text-sky-400">{r}</span>
          ))}
        </div>
      )}
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] text-muted">Games:</span>
        {product.gamePlans.length === 0 ? (
          <span className="text-[10px] text-muted">none — assign via Admin → Game ordering</span>
        ) : (
          product.gamePlans.map((gp) => (
            <span key={gp.id} className="rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-medium text-accent">{gp.game.name}</span>
          ))
        )}
      </div>
      {error && <p className="mt-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">{error}</p>}
      {editing && <div className="mt-4"><ProductForm product={product} regions={regions} /></div>}
    </li>
  );
}

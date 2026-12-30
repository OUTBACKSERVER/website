"use client";

import { useActionState, useState } from "react";
import { saveProduct, type AuthResult } from "@/lib/actions";
import { mergePricing, mergeLimits } from "@/lib/order";
import { inputClass, btnPrimary } from "@/components/ui";

type ProductData = {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  interval: string;
  memoryMb: number;
  cpuPercent: number;
  diskMb: number;
  maxServers: number;
  cpuCores: number;
  cpuThreads: number;
  bandwidth: string;
  regions: string[];
  extrasPricing: unknown;
  type: string;
  active: boolean;
  outOfStock: boolean;
};

export function ProductForm({ product, regions }: {
  product?: ProductData;
  regions: { vps: string[]; dedicated: string[] };
}) {
  const [state, formAction, pending] = useActionState<AuthResult | null, FormData>(saveProduct, null);
  const [type, setType] = useState(product?.type ?? "vps");
  const isGame = type === "game";
  const pricing = mergePricing(product?.extrasPricing);
  const limits = mergeLimits(product?.extrasPricing);
  const regionOptions = type === "dedicated" ? regions.dedicated : regions.vps;
  const selectedRegions = new Set(product?.regions ?? []);

  return (
    <form action={formAction} className="space-y-3 rounded-2xl border border-border bg-card p-5">
      {product && <input type="hidden" name="id" value={product.id} />}
      <input name="name" required defaultValue={product?.name} placeholder="Plan name (e.g. Starter)" className={inputClass} />
      <input name="description" defaultValue={product?.description} placeholder="Short description" className={inputClass} />
      <div className="grid grid-cols-2 gap-3">
        <input name="priceDollars" type="number" step="0.01" min="0" required defaultValue={product ? product.priceCents / 100 : undefined} placeholder="Price ($)" className={inputClass} />
        <select name="interval" defaultValue={product?.interval ?? "month"} className={inputClass}>
          <option value="month">per month</option>
          <option value="year">per year</option>
        </select>
      </div>

      <label className="block text-xs text-muted">Server type
        <select name="type" value={type} onChange={(e) => setType(e.target.value)} className={`${inputClass} mt-1`}>
          <option value="vps">VPS — provisioned manually by admin</option>
          <option value="dedicated">Dedicated Servers — auto-provisioned</option>
          <option value="game">Game plans — auto-provisioned via game ordering</option>
        </select>
      </label>

      {isGame ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <input name="memoryMb" type="number" required defaultValue={product?.memoryMb ?? 2048} placeholder="RAM (MB)" className={inputClass} />
            <input name="cpuPercent" type="number" required defaultValue={product?.cpuPercent ?? 100} placeholder="CPU (%)" className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input name="diskMb" type="number" required defaultValue={product?.diskMb ?? 10240} placeholder="Disk (MB)" className={inputClass} />
            <input name="maxServers" type="number" required defaultValue={product?.maxServers ?? 1} placeholder="Max servers" className={inputClass} />
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <input name="cpuCores" type="number" min="0" defaultValue={product?.cpuCores || ""} placeholder="CPU cores" className={inputClass} />
            <input name="cpuThreads" type="number" min="0" defaultValue={product?.cpuThreads || ""} placeholder="CPU threads" className={inputClass} />
          </div>
          <div className="grid grid-cols-[1fr_88px] gap-3">
            <input name="memoryGb" type="number" step="0.1" min="0" defaultValue={product ? product.memoryMb / 1024 : ""} placeholder="Memory (GB)" className={inputClass} />
            <span className="flex items-center rounded-lg border border-border bg-background px-2 text-xs text-muted">GB</span>
          </div>
          <div className="grid grid-cols-[1fr_88px] gap-3">
            <input name="storageSize" type="number" step="0.1" min="0" defaultValue={product ? product.diskMb / (product.diskMb >= 1048576 ? 1048576 : 1024) : ""} placeholder="Storage" className={inputClass} />
            <select name="storageUnit" defaultValue={product && product.diskMb >= 1048576 ? "tb" : "gb"} className={inputClass}>
              <option value="gb">GB</option>
              <option value="tb">TB</option>
            </select>
          </div>
          <input name="bandwidth" maxLength={120} defaultValue={product?.bandwidth} placeholder="Bandwidth (e.g. 1 Gbps unmetered, 20 TB)" className={inputClass} />
          <div>
            <p className="mb-1.5 text-xs font-medium text-muted">Extra pricing ($/month)</p>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs text-muted">Per extra IP<input name="priceIp" type="number" step="0.01" min="0" defaultValue={pricing.ipCents / 100} placeholder="10" className={`${inputClass} mt-1`} /></label>
              <label className="text-xs text-muted">Per GB extra RAM<input name="priceRamGb" type="number" step="0.01" min="0" defaultValue={pricing.ramGbCents / 100} placeholder="0.50" className={`${inputClass} mt-1`} /></label>
              <label className="text-xs text-muted">Per GB extra storage<input name="priceStorageGb" type="number" step="0.001" min="0" defaultValue={pricing.storageGbCents / 100} placeholder="0.02" className={`${inputClass} mt-1`} /></label>
              <label className="text-xs text-muted">Per Gbit extra bandwidth<input name="priceBandwidthGbps" type="number" step="0.01" min="0" defaultValue={pricing.bandwidthGbpsCents / 100} placeholder="5" className={`${inputClass} mt-1`} /></label>
            </div>
            <p className="mt-1 text-[11px] text-muted">First IP is included in the plan price. Leave at defaults for $10/IP, $0.50/GB RAM, $0.02/GB storage, $5/Gbit.</p>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-medium text-muted">Customer limits — set 0 for unlimited</p>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs text-muted">Max IP addresses<input name="maxIps" type="number" min="0" defaultValue={limits.maxIps} placeholder="64" className={`${inputClass} mt-1`} /></label>
              <label className="text-xs text-muted">Max extra RAM (GB)<input name="maxRamGb" type="number" min="0" defaultValue={limits.maxRamGb} placeholder="512" className={`${inputClass} mt-1`} /></label>
              <label className="text-xs text-muted">Max extra storage (GB)<input name="maxStorageGb" type="number" min="0" defaultValue={limits.maxStorageGb} placeholder="1024" className={`${inputClass} mt-1`} /></label>
              <label className="text-xs text-muted">Max extra bandwidth (Gbit)<input name="maxBandwidthGbps" type="number" min="0" defaultValue={limits.maxBandwidthGbps} placeholder="10" className={`${inputClass} mt-1`} /></label>
            </div>
            <p className="mt-1 text-[11px] text-muted">Defaults: 64 IPs, 512 GB RAM, 1 TB storage, 10 Gbit. Unlimited fields become a number box at checkout instead of a slider.</p>
          </div>
          <input type="hidden" name="cpuPercent" value={product?.cpuPercent ?? 100} />
          <input type="hidden" name="maxServers" value={product?.maxServers ?? 1} />

          <div>
            <p className="mb-1.5 text-xs text-muted">Available regions{type === "dedicated" ? " (dedicated)" : " (VPS)"} — blank selection = all regions</p>
            {regionOptions.length === 0 ? (
              <p className="text-xs text-muted">No regions configured — add them under Admin → Regions first.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {regionOptions.map((r) => (
                  <label key={r} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs has-checked:border-accent has-checked:bg-accent/10">
                    <input type="checkbox" name="regions" value={r} defaultChecked={selectedRegions.has(r)} className="accent-primary" />
                    {r}
                  </label>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      <div className="flex gap-6">
        <label className="flex items-center gap-2 text-sm text-muted">
          <input name="active" type="checkbox" defaultChecked={product?.active ?? true} className="accent-primary" /> Visible in shop
        </label>
        <label className="flex items-center gap-2 text-sm text-muted">
          <input name="outOfStock" type="checkbox" defaultChecked={product?.outOfStock ?? false} className="accent-primary" /> Out of stock
        </label>
      </div>
      {state?.error && <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">{state.error}</div>}
      <button type="submit" disabled={pending} className={`${btnPrimary} w-full`}>
        {pending ? "Saving…" : product ? "Save changes" : "Create plan"}
      </button>
    </form>
  );
}

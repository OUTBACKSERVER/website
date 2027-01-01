"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Cpu, HardDrive, MemoryStick, Server, ArrowRight } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

type Plan = {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  interval: string;
  memoryMb: number;
  cpuPercent: number;
  diskMb: number;
  maxServers: number;
  cpuCores: number;
  cpuThreads: number;
  bandwidth: string;
  regions: string[];
  type: string;
  outOfStock: boolean;
};

type PlanKind = "dedicated" | "vps";

const fmtSize = (mb: number) => {
  const gb = mb / 1024;
  return gb >= 1024 ? `${(gb / 1024).toFixed(gb % 1024 ? 1 : 0)} TB` : `${gb.toFixed(gb % 1 ? 1 : 0)} GB`;
};

export const currencySymbol = (c: string) => {
  const u = c.toUpperCase();
  if (u === "EUR") return "€";
  if (u === "GBP") return "£";
  if (u === "AUD") return "A$";
  return "$";
};

export function DedicatedBrowser({ plans }: { plans: Plan[] }) {
  const [type, setType] = useState<PlanKind>("dedicated");
  const filtered = useMemo(() => plans.filter((p) => p.type === type), [plans, type]);
  const kindLabel = type === "dedicated" ? "Dedicated Servers" : "VPS";

  return (
    <div className="mt-8">
      <div className="w-56">
        <Select value={type} onValueChange={(v) => setType(v as PlanKind)}>
          <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="dedicated">Dedicated Servers</SelectItem>
            <SelectItem value="vps">VPS</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <p className="mt-8 rounded-xl border bg-card p-10 text-center text-muted-foreground">
          No {kindLabel.toLowerCase()} plans yet — check back soon.
        </p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <Card key={p.id} className="flex flex-col transition-colors hover:border-primary/40">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-lg">{p.name}</CardTitle>
                  <Badge variant={p.type === "dedicated" ? "default" : "secondary"}>
                    {p.type === "dedicated" ? "Dedicated" : "VPS"}
                  </Badge>
                  {p.outOfStock && <Badge variant="outline" className="border-amber-500/50 text-amber-600 dark:text-amber-400">Out of stock</Badge>}
                </div>
                {p.description && <p className="text-sm text-muted-foreground">{p.description}</p>}
                <div className="pt-2 text-3xl font-bold tracking-tight">
                  {currencySymbol(p.currency)}{(p.priceCents / 100).toFixed(2)}
                  <span className="text-sm font-normal text-muted-foreground">/{p.interval === "year" ? "yr" : "mo"}</span>
                </div>
              </CardHeader>
              <CardContent className="flex-1">
                <ul className="space-y-2 text-sm text-muted-foreground">
                  {(p.cpuCores > 0 || p.cpuThreads > 0) ? (
                    <li className="flex items-center gap-2"><Cpu className="size-4 text-primary" />{p.cpuCores || "—"} cores{p.cpuThreads ? ` · ${p.cpuThreads} threads` : ""}</li>
                  ) : (
                    <li className="flex items-center gap-2"><Cpu className="size-4 text-primary" />{p.cpuPercent}% CPU</li>
                  )}
                  <li className="flex items-center gap-2"><MemoryStick className="size-4 text-primary" />{fmtSize(p.memoryMb)} RAM</li>
                  <li className="flex items-center gap-2"><HardDrive className="size-4 text-primary" />{fmtSize(p.diskMb)} disk</li>
                  {p.bandwidth && <li className="flex items-center gap-2"><Server className="size-4 text-primary" />{p.bandwidth}</li>}
                  <li className="flex items-center gap-2"><Server className="size-4 text-primary" />Up to {p.maxServers} server{p.maxServers === 1 ? "" : "s"}</li>
                </ul>
                {p.regions.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {p.regions.map((r) => (
                      <Badge key={r} variant="outline" className="text-[10px] font-medium">{r}</Badge>
                    ))}
                  </div>
                )}
              </CardContent>
              <CardFooter>
                {p.outOfStock ? (
                  <Button variant="outline" className="w-full" disabled>Out of stock</Button>
                ) : (
                  <Link href={`/order/plan/${p.id}`} className={cn(buttonVariants(), "w-full")}>
                    Configure <ArrowRight className="size-4" />
                  </Link>
                )}
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

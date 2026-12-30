"use client";

import { useState } from "react";
import { Globe, Network, Database } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Offering } from "@/lib/offerings";

type Tab = "domains" | "ips" | "storage";

const TABS: { value: Tab; label: string; icon: typeof Globe }[] = [
  { value: "domains", label: "Domains", icon: Globe },
  { value: "ips", label: "IP Addresses", icon: Network },
  { value: "storage", label: "Object Storage", icon: Database },
];

export function OfferingsBrowser({ offerings }: { offerings: Record<Tab, Offering[]> }) {
  const [tab, setTab] = useState<Tab>("domains");
  const active = TABS.find((t) => t.value === tab)!;

  return (
    <div className="mt-8">
      <div className="w-64">
        <Select value={tab} onValueChange={(v) => setTab(v as Tab)}>
          <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            {TABS.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
        <active.icon className="size-4 text-primary" />
        {active.label} aren't available yet — everything below is coming soon.
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {offerings[tab].map((o) => (
          <Card key={o.name} className="flex flex-col">
            <CardHeader>
              <CardTitle className="text-lg">{o.name}</CardTitle>
              <div className="pt-1 text-2xl font-bold tracking-tight">
                {o.price}
                {o.period && <span className="text-sm font-normal text-muted-foreground">/{o.period}</span>}
              </div>
            </CardHeader>
            <CardContent className="flex-1">
              <ul className="space-y-1.5 text-sm text-muted-foreground">
                {o.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <span className="mt-1.5 size-1 shrink-0 rounded-full bg-primary" />{f}
                  </li>
                ))}
              </ul>
            </CardContent>
            <CardFooter>
              <Button variant="outline" className="w-full" disabled>Coming soon</Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}

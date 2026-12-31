export const instant = false;

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getSiteName } from "@/lib/settings";
import { Server, ShieldCheck, Activity, Zap, ArrowRight } from "lucide-react";

const STATUS = process.env.NEXT_PUBLIC_STATUS_URL ?? "http://localhost:3002";

const features = [
  { icon: Server, title: "Isolated containers", desc: "Every server runs in its own hardened Docker container with CPU, RAM and disk limits." },
  { icon: Zap, title: "Instant provisioning", desc: "Pick a template, set resources, and your server is provisioned on an Ubuntu node automatically." },
  { icon: Activity, title: "Live analytics", desc: "CPU, RAM, network and disk graphs with 30-minute to 30-day history." },
  { icon: ShieldCheck, title: "Crash recovery", desc: "Automatic restart with cooldowns, crash-loop detection and customer notifications." },
];

export default async function Home() {
  const siteName = await getSiteName();
  return (
    <div className="flex min-h-svh flex-col">
      
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-10 text-center">
          <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
            Hosting that runs <span className="text-primary italic">down under</span>.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            Minecraft servers, Discord bots, web apps, VPS and dedicated servers —
            with a real control panel, live metrics and automatic crash recovery.
          </p>
          <div className="mt-10 flex justify-center gap-4">
            <Link href="/games" className={cn(buttonVariants({ size: "lg" }), "gap-2")}>
              Choose your game <ArrowRight className="size-4" />
            </Link>
            <Link href="/dedicated" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
              VPS & Dedicated
            </Link>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-24">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <Card key={f.title}>
                <CardHeader>
                  <f.icon className="mb-2 size-5 text-primary" />
                  <CardTitle className="text-base">{f.title}</CardTitle>
                  <CardDescription>{f.desc}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-sm text-muted-foreground">
          <span>© {siteName}</span>
          <div className="flex gap-4">
            <a href={STATUS} className="hover:text-foreground">Status</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

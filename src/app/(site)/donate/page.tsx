export const instant = false;

import { requireUser } from "@/lib/auth";
import { getDonationGoal, getDonationRaisedAudCents, getSiteName } from "@/lib/settings";
import { DonateForm } from "@/components/donate-form";
import { Heart } from "lucide-react";
import { getRates } from "@/lib/currency";
import { paypalEnabled } from "@/lib/paypal";

export const metadata = { title: "Donate" };

export default async function DonatePage() {
  await requireUser();
  const [siteName, rates, goal, raisedAudCents] = await Promise.all([
    getSiteName(),
    getRates(),
    getDonationGoal(),
    getDonationRaisedAudCents(),
  ]);
  const pct = goal ? Math.min(100, Math.round((raisedAudCents / goal.targetAudCents) * 100)) : 0;

  return (
    <div>
      <main className="mx-auto max-w-xl px-4 py-2">
        <h1 className="flex items-center gap-2 text-3xl font-bold"><Heart className="h-8 w-8 text-accent" /> Donate</h1>
        <p className="mt-2 text-muted">
          {siteName} is kept running by people who love games and servers. If you've enjoyed the service,
          a donation goes straight into keeping the lights on.
        </p>
        <div className="mt-4 rounded-2xl border border-accent/30 bg-accent/5 p-5">
          <h2 className="font-semibold">Where your donations go</h2>
          <p className="mt-1 text-sm text-muted">
            All donations go to <span className="text-foreground">hosting costs</span> — renting and running the
            servers that host your games, plus <span className="text-foreground">adding new nodes</span> in more
            locations and <span className="text-foreground">expanding</span> the network so we can offer more
            regions, bigger plans and faster hardware.
          </p>
        </div>
        {goal && (
          <div className="mt-4 rounded-2xl border border-accent/30 bg-accent/5 p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-semibold">{goal.title}</h2>
              <span className="text-sm font-medium text-accent">{pct}%</span>
            </div>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-sm text-muted">
              A${(raisedAudCents / 100).toLocaleString("en-AU", { minimumFractionDigits: 2 })} raised of{" "}
              A${(goal.targetAudCents / 100).toLocaleString("en-AU", { minimumFractionDigits: 2 })} goal
            </p>
          </div>
        )}
        <DonateForm siteName={siteName} rates={rates} paypalEnabled={paypalEnabled()} />
      </main>
    </div>
  );
}

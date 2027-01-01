export const instant = false;

import { requireUser } from "@/lib/auth";
import { getSiteName } from "@/lib/settings";
import { DonateForm } from "@/components/donate-form";
import { Heart } from "lucide-react";
import { getRates } from "@/lib/currency";
import { paypalEnabled } from "@/lib/paypal";

export const metadata = { title: "Donate" };

export default async function DonatePage() {
  await requireUser();
  const [siteName, rates] = await Promise.all([getSiteName(), getRates()]);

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
        <DonateForm siteName={siteName} rates={rates} paypalEnabled={paypalEnabled()} />
      </main>
    </div>
  );
}

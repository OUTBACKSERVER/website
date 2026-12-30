export const instant = false;

import { requireAdmin } from "@/lib/auth";
import { getPlanRegions } from "@/lib/regions";
import { RegionLists } from "@/components/region-lists";
import { MapPin } from "lucide-react";

export const metadata = { title: "Regions" };

export default async function AdminRegionsPage() {
  await requireAdmin();
  const [vps, dedicated] = await Promise.all([getPlanRegions("vps"), getPlanRegions("dedicated")]);

  return (
    <div>
      <main className="mx-auto max-w-3xl px-4 py-2">
        <h1 className="flex items-center gap-2 text-3xl font-bold"><MapPin className="h-7 w-7 text-accent" /> Regions</h1>
        <p className="mt-2 text-muted">
          The locations customers can pick for VPS and Dedicated Servers at checkout. This is just a list — it doesn't
          provision anything; use it to know where each customer wants their server when you assign it in the panel.
        </p>
        <RegionLists vps={vps} dedicated={dedicated} />
      </main>
    </div>
  );
}

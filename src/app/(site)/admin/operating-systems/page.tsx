export const instant = false;

import { requireAdmin } from "@/lib/auth";
import { getPlanOs } from "@/lib/os";
import { OsLists } from "@/components/os-lists";
import { MonitorCog } from "lucide-react";

export const metadata = { title: "Operating systems" };

export default async function AdminOsPage() {
  await requireAdmin();
  const [vps, dedicated] = await Promise.all([getPlanOs("vps"), getPlanOs("dedicated")]);

  return (
    <div>
      <main className="mx-auto max-w-3xl px-4 py-2">
        <h1 className="flex items-center gap-2 text-3xl font-bold"><MonitorCog className="h-7 w-7 text-accent" /> Operating systems</h1>
        <p className="mt-2 text-muted">
          The OS choices customers see when configuring a VPS or Dedicated Server. Separate lists per type —
          leave a list untouched to use the built-in defaults (Ubuntu, Debian, AlmaLinux, Rocky, Windows Server).
          Removing every entry also restores the defaults.
        </p>
        <OsLists vps={vps} dedicated={dedicated} />
      </main>
    </div>
  );
}

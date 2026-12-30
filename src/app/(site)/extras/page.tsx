export const instant = false;

import { OfferingsBrowser } from "@/components/offerings-browser";
import { OFFERINGS } from "@/lib/offerings";

export const metadata = { title: "Extras" };

export default function ExtrasPage() {
  return (
    <div>
      <main className="mx-auto max-w-6xl px-4 py-2">
        <h1 className="text-3xl font-bold">Extras</h1>
        <p className="mt-2 text-muted">
          Domains, IP addresses and object storage to go with your servers — provisioned by our team.
        </p>
        <OfferingsBrowser offerings={OFFERINGS} />
      </main>
    </div>
  );
}

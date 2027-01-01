export const instant = false;

import { requireAdmin } from "@/lib/auth";
import { isDevMode } from "@/lib/dev";
import { getCheckoutEnabled, getDonationGoal, getServerCreationEnabled, getSiteName } from "@/lib/settings";
import { DevModeCard } from "@/components/dev-mode-card";
import { DonationGoalCard } from "@/components/donation-goal-card";
import { SiteNameCard } from "@/components/site-name-card";
import { StoreControlsCard } from "@/components/store-controls-card";
import { UnstickCard } from "@/components/unstick-card";
import { UpdateCard } from "@/components/update-card";

export const metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  await requireAdmin();
  const devMode = await isDevMode();
  const siteName = await getSiteName();
  const [checkoutEnabled, serverCreationEnabled, donationGoal] = await Promise.all([
    getCheckoutEnabled(),
    getServerCreationEnabled(),
    getDonationGoal(),
  ]);

  return (
    <div>
      <main className="mx-auto max-w-4xl px-4 py-2">
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="mt-2 text-muted">Store-wide configuration.</p>
        <div className="mt-6 grid max-w-5xl gap-6 lg:grid-cols-2">
          <SiteNameCard name={siteName} />
          <DonationGoalCard goal={donationGoal} />
          <DevModeCard enabled={devMode} />
          <StoreControlsCard checkoutEnabled={checkoutEnabled} serverCreationEnabled={serverCreationEnabled} />
          <UnstickCard />
          <UpdateCard />
        </div>
      </main>
    </div>
  );
}

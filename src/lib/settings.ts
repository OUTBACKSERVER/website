import { prisma } from "@/lib/prisma";
import { getRates, isCheckoutCurrency } from "@/lib/currency";

export const SITE_NAME_KEY = "site.name";
export const DEFAULT_SITE_NAME = "OutbackServers";

export async function getSiteName(): Promise<string> {
  const row = await prisma.setting.findUnique({ where: { key: SITE_NAME_KEY } });
  return row?.value?.trim() || DEFAULT_SITE_NAME;
}

export const CHECKOUT_ENABLED_KEY = "store.checkoutEnabled";
export const SERVER_CREATION_KEY = "server.creationEnabled";

/** Store toggles — missing row means enabled (default ON). */
export async function getCheckoutEnabled(): Promise<boolean> {
  const row = await prisma.setting.findUnique({ where: { key: CHECKOUT_ENABLED_KEY } });
  return row?.value !== "false";
}

export async function getServerCreationEnabled(): Promise<boolean> {
  const row = await prisma.setting.findUnique({ where: { key: SERVER_CREATION_KEY } });
  return row?.value !== "false";
}

export const DONATE_GOAL_KEY = "donate.goal";

export type DonationGoal = { title: string; targetAudCents: number };

export async function getDonationGoal(): Promise<DonationGoal | null> {
  const row = await prisma.setting.findUnique({ where: { key: DONATE_GOAL_KEY } });
  if (!row?.value) return null;
  try {
    const g = JSON.parse(row.value) as DonationGoal;
    if (!g.title?.trim() || !(g.targetAudCents > 0)) return null;
    return { title: g.title.trim().slice(0, 120), targetAudCents: Math.round(g.targetAudCents) };
  } catch {
    return null;
  }
}

// Total paid donations converted back to AUD cents. New donations are stored
// in AUD; older ones in the customer's presentment currency are converted at
// current rates (small drift is acceptable for a progress bar).
export async function getDonationRaisedAudCents(): Promise<number> {
  const payments = await prisma.payment.findMany({
    where: { status: "paid", memo: { startsWith: "Donation" } },
    select: { amountCents: true, currency: true },
  });
  if (payments.length === 0) return 0;
  const rates = await getRates();
  let total = 0;
  for (const p of payments) {
    const ccy = p.currency.toLowerCase();
    if (ccy === "aud") total += p.amountCents;
    else if (isCheckoutCurrency(ccy)) total += Math.round(p.amountCents / rates[ccy]);
  }
  return total;
}

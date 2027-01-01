"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function setDevMode(enabled: boolean): Promise<{ ok: boolean }> {
  await requireAdmin();
  await prisma.setting.upsert({
    where: { key: "dev.mode" },
    update: { value: enabled ? "true" : "false" },
    create: { key: "dev.mode", value: enabled ? "true" : "false" },
  });
  revalidatePath("/admin/settings");
  revalidatePath("/admin");
  return { ok: true };
}

export async function setCheckoutEnabled(enabled: boolean): Promise<{ ok: boolean }> {
  await requireAdmin();
  await prisma.setting.upsert({
    where: { key: "store.checkoutEnabled" },
    update: { value: enabled ? "true" : "false" },
    create: { key: "store.checkoutEnabled", value: enabled ? "true" : "false" },
  });
  revalidatePath("/admin/settings");
  revalidatePath("/order", "layout");
  return { ok: true };
}

export async function setServerCreationEnabled(enabled: boolean): Promise<{ ok: boolean }> {
  await requireAdmin();
  await prisma.setting.upsert({
    where: { key: "server.creationEnabled" },
    update: { value: enabled ? "true" : "false" },
    create: { key: "server.creationEnabled", value: enabled ? "true" : "false" },
  });
  revalidatePath("/admin/settings");
  return { ok: true };
}

export async function saveSiteName(name: string): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const trimmed = name.trim().slice(0, 60);
  if (!trimmed) return { ok: false, error: "Name can't be empty." };
  await prisma.setting.upsert({
    where: { key: "site.name" },
    update: { value: trimmed },
    create: { key: "site.name", value: trimmed },
  });
  revalidateTag("site-name", "max");
  revalidatePath("/", "layout");
  return { ok: true };
}

import { DONATE_GOAL_KEY, DONATE_PROGRESS_RESET_KEY } from "@/lib/settings";

export async function saveDonationGoal(title: string, targetAudDollars: number): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const t = title.trim().slice(0, 120);
  const cents = Math.round(Number(targetAudDollars) * 100);
  if (!t || !Number.isFinite(cents) || cents <= 0) {
    await prisma.setting.deleteMany({ where: { key: DONATE_GOAL_KEY } });
  } else {
    const value = JSON.stringify({ title: t, targetAudCents: cents });
    await prisma.setting.upsert({
      where: { key: DONATE_GOAL_KEY },
      update: { value },
      create: { key: DONATE_GOAL_KEY, value },
    });
  }
  revalidatePath("/donate");
  revalidatePath("/admin/settings");
  return { ok: true };
}

export async function resetDonationProgress(): Promise<{ ok: boolean }> {
  await requireAdmin();
  await prisma.setting.upsert({
    where: { key: DONATE_PROGRESS_RESET_KEY },
    update: { value: new Date().toISOString() },
    create: { key: DONATE_PROGRESS_RESET_KEY, value: new Date().toISOString() },
  });
  revalidatePath("/donate");
  revalidatePath("/admin/settings");
  return { ok: true };
}

export type UnstickScope = "games" | "products" | "orders";

export async function unstickItems(scope: UnstickScope): Promise<{ ok: boolean; count: number }> {
  await requireAdmin();

  let count = 0;
  if (scope === "games") {
    const r = await prisma.game.updateMany({ where: { active: false }, data: { active: true } });
    count = r.count;
    revalidatePath("/games");
  } else if (scope === "products") {
    const r = await prisma.product.updateMany({ where: { active: false }, data: { active: true } });
    count = r.count;
    revalidatePath("/dedicated");
    revalidatePath("/admin/products");
  } else {
    // Orders stuck mid-provisioning or failed get sent back to PAID so the
    // worker retries them.
    const r = await prisma.order.updateMany({
      where: { status: { in: ["PROVISIONING", "FAILED"] } },
      data: { status: "PAID", error: "" },
    });
    count = r.count;
    revalidatePath("/dashboard");
  }

  revalidatePath("/admin/settings");
  return { ok: true, count };
}

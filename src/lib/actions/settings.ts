"use server";

import { revalidatePath } from "next/cache";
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

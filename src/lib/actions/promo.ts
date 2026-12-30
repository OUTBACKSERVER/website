"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const promoSchema = z.object({
  code: z.string().min(2).max(40).transform((s) => s.trim().toUpperCase()),
  kind: z.enum(["percent", "amount"]),
  value: z.coerce.number().min(0),
  maxUses: z.coerce.number().int().min(0).max(1000000).default(0),
  expiresAt: z.string().optional(),
  productIds: z.array(z.string()).default([]),
});

export async function createPromo(_prev: { ok: boolean; error?: string } | null, formData: FormData) {
  await requireAdmin();
  const productIds = formData.getAll("productIds").map(String).filter(Boolean);
  const parsed = promoSchema.safeParse({
    code: formData.get("code"),
    kind: formData.get("kind"),
    value: formData.get("value"),
    maxUses: formData.get("maxUses") || 0,
    expiresAt: formData.get("expiresAt") || undefined,
    productIds,
  });
  if (!parsed.success) return { ok: false, error: "Check the fields — code and a discount value are required." };

  const d = parsed.data;
  const percentOff = d.kind === "percent" ? Math.min(100, Math.round(d.value)) : 0;
  const amountOffCents = d.kind === "amount" ? Math.round(d.value * 100) : 0;
  if (percentOff <= 0 && amountOffCents <= 0) return { ok: false, error: "Discount must be greater than zero." };

  const expiresAt = d.expiresAt ? new Date(`${d.expiresAt}T23:59:59`) : null;
  if (expiresAt && Number.isNaN(expiresAt.getTime())) return { ok: false, error: "Invalid expiry date." };

  try {
    await prisma.promoCode.create({
      data: {
        code: d.code,
        percentOff,
        amountOffCents,
        maxUses: d.maxUses,
        expiresAt,
        productIds: d.productIds,
      },
    });
  } catch {
    return { ok: false, error: "That code already exists." };
  }

  revalidatePath("/admin/promo-codes");
  return { ok: true };
}

export async function setPromoActive(id: string, active: boolean) {
  await requireAdmin();
  await prisma.promoCode.update({ where: { id }, data: { active } });
  revalidatePath("/admin/promo-codes");
}

export async function deletePromo(id: string) {
  await requireAdmin();
  await prisma.promoCode.delete({ where: { id } });
  revalidatePath("/admin/promo-codes");
}

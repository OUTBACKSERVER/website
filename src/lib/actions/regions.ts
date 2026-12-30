"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getPlanRegions, setPlanRegions, type RegionKind } from "@/lib/regions";

export type RegionResult = { ok: boolean; error?: string };

const kindSchema = z.enum(["vps", "dedicated"]);
const nameSchema = z.string().trim().min(1).max(120);

export async function addRegion(_prev: RegionResult | null, formData: FormData): Promise<RegionResult> {
  await requireAdmin();
  const kind = kindSchema.safeParse(formData.get("kind"));
  const name = nameSchema.safeParse(formData.get("name"));
  if (!kind.success || !name.success) return { ok: false, error: "Pick a type and enter a region name." };
  const regions = await getPlanRegions(kind.data);
  if (regions.some((r) => r.toLowerCase() === name.data.toLowerCase())) {
    return { ok: false, error: "That region already exists." };
  }
  await setPlanRegions(kind.data, [...regions, name.data]);
  revalidatePath("/admin/regions");
  return { ok: true };
}

export async function removeRegion(kind: RegionKind, name: string): Promise<RegionResult> {
  await requireAdmin();
  const regions = await getPlanRegions(kind);
  await setPlanRegions(kind, regions.filter((r) => r !== name));
  revalidatePath("/admin/regions");
  return { ok: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getPlanOs, setPlanOs, type OsKind } from "@/lib/os";

export type OsResult = { ok: boolean; error?: string };

const kindSchema = z.enum(["vps", "dedicated"]);
const nameSchema = z.string().trim().min(1).max(120);

export async function addOs(_prev: OsResult | null, formData: FormData): Promise<OsResult> {
  await requireAdmin();
  const kind = kindSchema.safeParse(formData.get("kind"));
  const name = nameSchema.safeParse(formData.get("name"));
  if (!kind.success || !name.success) return { ok: false, error: "Pick a type and enter an OS name." };
  const oses = await getPlanOs(kind.data);
  if (oses.some((o) => o.toLowerCase() === name.data.toLowerCase())) {
    return { ok: false, error: "That OS already exists." };
  }
  await setPlanOs(kind.data, [...oses, name.data]);
  revalidatePath("/admin/operating-systems");
  return { ok: true };
}

export async function removeOs(kind: OsKind, name: string): Promise<OsResult> {
  await requireAdmin();
  const oses = await getPlanOs(kind);
  const next = oses.filter((o) => o !== name);
  // Removing the last entry restores the built-in defaults.
  await setPlanOs(kind, next);
  revalidatePath("/admin/operating-systems");
  return { ok: true };
}

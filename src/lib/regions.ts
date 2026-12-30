import { prisma } from "@/lib/prisma";

export type RegionKind = "vps" | "dedicated";

const KEYS: Record<RegionKind, string> = { vps: "regions.vps", dedicated: "regions.dedicated" };

/** Region names customers can pick at checkout. Informational only — the
 *  panel admin uses them to know where the customer wants the server. */
export async function getPlanRegions(kind: RegionKind): Promise<string[]> {
  const row = await prisma.setting.findUnique({ where: { key: KEYS[kind] } });
  try {
    const arr = JSON.parse(row?.value ?? "[]");
    return Array.isArray(arr) ? arr.filter((r): r is string => typeof r === "string") : [];
  } catch {
    return [];
  }
}

export async function setPlanRegions(kind: RegionKind, regions: string[]): Promise<void> {
  const clean = [...new Set(regions.map((r) => r.trim()).filter(Boolean))].slice(0, 100);
  await prisma.setting.upsert({
    where: { key: KEYS[kind] },
    update: { value: JSON.stringify(clean) },
    create: { key: KEYS[kind], value: JSON.stringify(clean) },
  });
}

import { prisma } from "@/lib/prisma";

export type OsKind = "vps" | "dedicated";

const KEYS: Record<OsKind, string> = { vps: "os.vps", dedicated: "os.dedicated" };

/** Built-in options used when no custom list has been saved for a type. */
export const DEFAULT_OS: string[] = [
  "Ubuntu 24.04 LTS",
  "Debian 12",
  "AlmaLinux 9",
  "Rocky Linux 9",
  "Windows Server 2022",
];

/** OS names customers can pick at checkout for a plan type.
 *  Falls back to DEFAULT_OS when the admin hasn't configured a list. */
export async function getPlanOs(kind: OsKind): Promise<string[]> {
  const row = await prisma.setting.findUnique({ where: { key: KEYS[kind] } });
  try {
    const arr = JSON.parse(row?.value ?? "[]");
    const list = Array.isArray(arr) ? arr.filter((r): r is string => typeof r === "string" && r.trim().length > 0) : [];
    return list.length > 0 ? list : DEFAULT_OS;
  } catch {
    return DEFAULT_OS;
  }
}

export async function setPlanOs(kind: OsKind, oses: string[]): Promise<void> {
  const clean = [...new Set(oses.map((r) => r.trim()).filter(Boolean))].slice(0, 100);
  await prisma.setting.upsert({
    where: { key: KEYS[kind] },
    update: { value: JSON.stringify(clean) },
    create: { key: KEYS[kind], value: JSON.stringify(clean) },
  });
}

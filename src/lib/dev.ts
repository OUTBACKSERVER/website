import { prisma } from "@/lib/prisma";

/** Dev mode: everything is free at checkout and credits show as unlimited.
 *  Toggle at Admin → Settings. NEVER enable in production. */
export async function isDevMode(): Promise<boolean> {
  const row = await prisma.setting.findUnique({ where: { key: "dev.mode" } });
  return row?.value === "true";
}

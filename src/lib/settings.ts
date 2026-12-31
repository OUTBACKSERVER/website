import { prisma } from "@/lib/prisma";

export const SITE_NAME_KEY = "site.name";
export const DEFAULT_SITE_NAME = "OutbackServers";

export async function getSiteName(): Promise<string> {
  const row = await prisma.setting.findUnique({ where: { key: SITE_NAME_KEY } });
  return row?.value?.trim() || DEFAULT_SITE_NAME;
}

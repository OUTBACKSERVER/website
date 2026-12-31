import { prisma } from "@/lib/prisma";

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

"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import argon2 from "argon2";
import { prisma } from "@/lib/prisma";
import { createSession, destroySession, verifyPassword, requireAdmin, requireUser } from "@/lib/auth";
import { ensureAdminUser } from "@/lib/bootstrap";

export type RegisterResult = { ok: boolean; error?: string };

const schema = z.object({
  username: z.string().min(3).max(32).regex(/^[a-zA-Z0-9_.-]+$/),
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

const PANEL = process.env.NEXT_PUBLIC_PANEL_URL ?? "http://localhost:3000";

export async function register(_prev: RegisterResult | null, formData: FormData): Promise<RegisterResult> {
  const parsed = schema.safeParse({
    username: formData.get("username"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { ok: false, error: "Username 3-32 chars (letters, numbers, _.-), valid email, password 8+ chars." };
  }

  const { username, email, password } = parsed.data;
  const existing = await prisma.user.findFirst({
    where: { OR: [{ username }, { email: email.toLowerCase() }] },
  });
  if (existing) return { ok: false, error: "Username or email already in use." };

  await prisma.user.create({
    data: {
      username,
      email: email.toLowerCase(),
      passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
    },
  });

  redirect(`${PANEL}/login?registered=1`);
}

export type AuthResult = { ok: boolean; error?: string };

export async function login(_prev: AuthResult | null, formData: FormData): Promise<AuthResult> {
  const parsed = z.object({
    login: z.string().min(1),
    password: z.string().min(1),
  }).safeParse({ login: formData.get("login"), password: formData.get("password") });
  if (!parsed.success) return { ok: false, error: "Enter your username/email and password." };

  const { login: ident, password } = parsed.data;
  await ensureAdminUser();
  const user = await prisma.user.findFirst({
    where: { OR: [{ username: ident }, { email: ident.toLowerCase() }] },
  });
  if (!user || !(await verifyPassword(user.passwordHash, password))) {
    return { ok: false, error: "Invalid credentials." };
  }
  if (user.status !== "ACTIVE") return { ok: false, error: "Account is not active yet." };

  await createSession(user.id);
  redirect(user.role === "ADMIN" ? "/admin/products" : "/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/");
}

const productSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1).max(80),
  description: z.string().max(500).default(""),
  priceDollars: z.coerce.number().min(0).max(100000),
  interval: z.enum(["month", "year"]).default("month"),
  memoryMb: z.coerce.number().int().min(0).max(1048576).optional(),
  memoryGb: z.coerce.number().min(0).max(1024).optional(),
  storageSize: z.coerce.number().min(0).max(102400).optional(),
  storageUnit: z.enum(["gb", "tb"]).optional(),
  cpuPercent: z.coerce.number().int().min(0).max(6400).optional(),
  diskMb: z.coerce.number().int().min(0).max(10485760).optional(),
  maxServers: z.coerce.number().int().min(1).max(100).optional(),
  cpuCores: z.coerce.number().int().min(0).max(256).optional(),
  cpuThreads: z.coerce.number().int().min(0).max(512).optional(),
  bandwidth: z.string().max(120).optional(),
  priceIp: z.coerce.number().min(0).max(10000).optional(),
  priceRamGb: z.coerce.number().min(0).max(1000).optional(),
  priceStorageGb: z.coerce.number().min(0).max(100).optional(),
  priceBandwidthGbps: z.coerce.number().min(0).max(10000).optional(),
  maxIps: z.coerce.number().int().min(0).max(4096).optional(),
  maxRamGb: z.coerce.number().int().min(0).max(100000).optional(),
  maxStorageGb: z.coerce.number().int().min(0).max(1000000).optional(),
  maxBandwidthGbps: z.coerce.number().int().min(0).max(100000).optional(),
  type: z.enum(["vps", "dedicated", "game"]).default("vps"),
  active: z.coerce.boolean().default(true),
  outOfStock: z.coerce.boolean().default(false),
});

export async function saveProduct(_prev: AuthResult | null, formData: FormData): Promise<AuthResult> {
  await requireAdmin();
  const parsed = productSchema.safeParse({
    id: formData.get("id") || undefined,
    name: formData.get("name"),
    description: formData.get("description"),
    priceDollars: formData.get("priceDollars"),
    interval: formData.get("interval"),
    memoryMb: formData.get("memoryMb") || undefined,
    memoryGb: formData.get("memoryGb") || undefined,
    storageSize: formData.get("storageSize") || undefined,
    storageUnit: formData.get("storageUnit") || undefined,
    cpuPercent: formData.get("cpuPercent") || undefined,
    diskMb: formData.get("diskMb") || undefined,
    maxServers: formData.get("maxServers") || undefined,
    cpuCores: formData.get("cpuCores") || undefined,
    cpuThreads: formData.get("cpuThreads") || undefined,
    bandwidth: formData.get("bandwidth") || undefined,
    priceIp: formData.get("priceIp") || undefined,
    priceRamGb: formData.get("priceRamGb") || undefined,
    priceStorageGb: formData.get("priceStorageGb") || undefined,
    priceBandwidthGbps: formData.get("priceBandwidthGbps") || undefined,
    maxIps: formData.get("maxIps") || undefined,
    maxRamGb: formData.get("maxRamGb") || undefined,
    maxStorageGb: formData.get("maxStorageGb") || undefined,
    maxBandwidthGbps: formData.get("maxBandwidthGbps") || undefined,
    type: formData.get("type"),
    active: formData.get("active") === "on" || formData.get("active") === "true",
    outOfStock: formData.get("outOfStock") === "on" || formData.get("outOfStock") === "true",
  });
  if (!parsed.success) return { ok: false, error: "Check the plan fields — name, price and server type are required." };

  const d = parsed.data;
  // Region checkboxes arrive as repeated "regions" fields.
  const regions = [...new Set(formData.getAll("regions").map(String).map((r) => r.trim()).filter(Boolean))].slice(0, 50);
  const data = {
    name: d.name,
    description: d.description,
    priceCents: Math.round(d.priceDollars * 100),
    currency: "USD",
    interval: d.interval,
    memoryMb: (d.memoryMb ?? Math.round((d.memoryGb ?? 0) * 1024)) || 2048,
    cpuPercent: d.cpuPercent ?? 100,
    diskMb: (d.diskMb ?? Math.round((d.storageSize ?? 0) * (d.storageUnit === "tb" ? 1048576 : 1024))) || 10240,
    maxServers: d.maxServers ?? 1,
    cpuCores: d.cpuCores ?? 0,
    cpuThreads: d.cpuThreads ?? 0,
    bandwidth: (d.bandwidth ?? "").trim(),
    regions,
    // Only overwrite extrasPricing when the VPS/dedicated pricing fields were submitted;
    // game plans don't show them, so keep whatever the plan already had.
    extrasPricing: d.priceIp !== undefined || d.priceRamGb !== undefined || d.priceStorageGb !== undefined || d.priceBandwidthGbps !== undefined ||
      d.maxIps !== undefined || d.maxRamGb !== undefined || d.maxStorageGb !== undefined || d.maxBandwidthGbps !== undefined
      ? {
          ipCents: Math.round((d.priceIp ?? 10) * 100),
          ramGbCents: Math.round((d.priceRamGb ?? 0.5) * 100),
          storageGbCents: Math.round((d.priceStorageGb ?? 0.02) * 100),
          bandwidthGbpsCents: Math.round((d.priceBandwidthGbps ?? 5) * 100),
          maxIps: d.maxIps ?? 64,
          maxRamGb: d.maxRamGb ?? 512,
          maxStorageGb: d.maxStorageGb ?? 1024,
          maxBandwidthGbps: d.maxBandwidthGbps ?? 10,
        }
      : d.id
        ? undefined
        : {
            ipCents: 1000,
            ramGbCents: 50,
            storageGbCents: 2,
            bandwidthGbpsCents: 500,
            maxIps: 64,
            maxRamGb: 512,
            maxStorageGb: 1024,
            maxBandwidthGbps: 10,
          },
    type: d.type,
    active: d.active,
    outOfStock: d.outOfStock,
  };
  if (d.id) {
    await prisma.product.update({ where: { id: d.id }, data });
  } else {
    await prisma.product.create({ data });
  }
  redirect("/admin/products");
}

export async function deleteProduct(productId: string): Promise<AuthResult> {
  await requireAdmin();
  const [subs, orders, gamePlans] = await Promise.all([
    prisma.subscription.count({ where: { productId } }),
    prisma.order.count({ where: { productId } }),
    prisma.gamePlan.count({ where: { productId } }),
  ]);
  if (subs + orders + gamePlans > 0) {
    return { ok: false, error: `Can't delete — this plan has ${subs + orders + gamePlans} subscription(s)/order(s)/game assignment(s). Edit it and untick "Visible in shop" to hide it instead.` };
  }
  await prisma.product.delete({ where: { id: productId } });
  redirect("/admin/products");
}

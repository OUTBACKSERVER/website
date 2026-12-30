"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import type { Prisma } from "@/generated/prisma/client";

export type ActionResult = { ok: boolean; error?: string };

const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "game";

const gameSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1).max(80),
  slug: z.string().max(60).optional(),
  description: z.string().max(1000).default(""),
  coverImage: z.string().max(500).default(""),
  templateId: z.string().optional(),
  featured: z.coerce.boolean().default(false),
  active: z.coerce.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

export async function saveGame(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = gameSchema.safeParse({
    id: formData.get("id") || undefined,
    name: formData.get("name"),
    slug: formData.get("slug") || undefined,
    description: formData.get("description"),
    coverImage: formData.get("coverImage"),
    templateId: formData.get("templateId") || undefined,
    featured: formData.get("featured") === "on",
    active: formData.get("active") === "on",
    sortOrder: formData.get("sortOrder"),
  });
  if (!parsed.success) return { ok: false, error: "Check the game fields." };
  const d = parsed.data;
  const slug = slugify(d.slug || d.name);

  const dupe = await prisma.game.findFirst({ where: { slug, ...(d.id ? { id: { not: d.id } } : {}) } });
  if (dupe) return { ok: false, error: "A game with that slug already exists." };
  if (d.templateId) {
    const t = await prisma.serverTemplate.findUnique({ where: { id: d.templateId } });
    if (!t) return { ok: false, error: "Template not found." };
  }

  const data = {
    name: d.name,
    slug,
    description: d.description,
    coverImage: d.coverImage,
    templateId: d.templateId || null,
    featured: d.featured,
    active: d.active,
    sortOrder: d.sortOrder,
  };
  if (d.id) {
    await prisma.game.update({ where: { id: d.id }, data });
    revalidatePath(`/admin/games/${d.id}`);
  } else {
    const g = await prisma.game.create({ data });
    redirect(`/admin/games/${g.id}`);
  }
  revalidatePath("/admin/games");
  revalidatePath("/games");
  return { ok: true };
}

export async function deleteGame(gameId: string): Promise<ActionResult> {
  await requireAdmin();
  await prisma.game.delete({ where: { id: gameId } });
  revalidatePath("/admin/games");
  revalidatePath("/games");
  redirect("/admin/games");
}

const versionSchema = z.object({
  id: z.string().optional(),
  gameId: z.string().min(1),
  label: z.string().min(1).max(60),
  edition: z.string().max(30).default(""),
  active: z.coerce.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

export async function saveVersion(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = versionSchema.safeParse({
    id: formData.get("id") || undefined,
    gameId: formData.get("gameId"),
    label: formData.get("label"),
    edition: formData.get("edition"),
    active: formData.get("active") === "on" || formData.get("active") === "true",
    sortOrder: formData.get("sortOrder"),
  });
  if (!parsed.success) return { ok: false, error: "Version label required." };
  const d = parsed.data;
  const data = { label: d.label, edition: d.edition, active: d.active, sortOrder: d.sortOrder };
  if (d.id) await prisma.gameVersion.update({ where: { id: d.id }, data });
  else await prisma.gameVersion.create({ data: { ...data, gameId: d.gameId } });
  revalidatePath(`/admin/games/${d.gameId}`);
  return { ok: true };
}

export async function deleteVersion(versionId: string, gameId: string): Promise<ActionResult> {
  await requireAdmin();
  await prisma.gameVersion.delete({ where: { id: versionId } });
  revalidatePath(`/admin/games/${gameId}`);
  return { ok: true };
}

/** Parse "value|label|description" lines into step options. */
function parseOptions(text: string) {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [value, label, ...rest] = l.split("|").map((p) => p.trim());
      return { value: value ?? "", label: label || value || "", description: rest.join(" | ") || undefined };
    })
    .filter((o) => o.value);
}

const stepSchema = z.object({
  id: z.string().optional(),
  gameId: z.string().min(1),
  key: z.string().min(1).max(40).regex(/^[a-z0-9_-]+$/),
  title: z.string().min(1).max(120),
  helpText: z.string().max(500).default(""),
  type: z.enum(["text", "select", "version"]).default("text"),
  required: z.coerce.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  optionsText: z.string().max(20000).default(""),
  minLength: z.coerce.number().int().min(0).max(1000).optional(),
  maxLength: z.coerce.number().int().min(1).max(1000).optional(),
  pattern: z.string().max(300).default(""),
  patternMessage: z.string().max(300).default(""),
  dependsStepKey: z.string().max(40).default(""),
  dependsEquals: z.string().max(120).default(""),
});

export async function saveStep(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = stepSchema.safeParse({
    id: formData.get("id") || undefined,
    gameId: formData.get("gameId"),
    key: formData.get("key"),
    title: formData.get("title"),
    helpText: formData.get("helpText"),
    type: formData.get("type"),
    required: formData.get("required") === "on",
    sortOrder: formData.get("sortOrder"),
    optionsText: formData.get("optionsText"),
    minLength: formData.get("minLength") || undefined,
    maxLength: formData.get("maxLength") || undefined,
    pattern: formData.get("pattern"),
    patternMessage: formData.get("patternMessage"),
    dependsStepKey: formData.get("dependsStepKey"),
    dependsEquals: formData.get("dependsEquals"),
  });
  if (!parsed.success) return { ok: false, error: "Check the step fields (key must be lowercase letters/numbers/-/_)." };
  const d = parsed.data;

  const validation: Record<string, unknown> = {};
  if (d.minLength) validation.minLength = d.minLength;
  if (d.maxLength) validation.maxLength = d.maxLength;
  if (d.pattern) {
    try { new RegExp(d.pattern); validation.pattern = d.pattern; } catch { return { ok: false, error: "Invalid regex pattern." }; }
    if (d.patternMessage) validation.patternMessage = d.patternMessage;
  }
  const dependsOn = d.dependsStepKey && d.dependsEquals !== ""
    ? { stepKey: d.dependsStepKey, equals: d.dependsEquals }
    : {};

  const data = {
    key: d.key,
    title: d.title,
    helpText: d.helpText,
    type: d.type,
    required: d.required,
    sortOrder: d.sortOrder,
    options: parseOptions(d.optionsText) as Prisma.InputJsonValue,
    validation: validation as Prisma.InputJsonValue,
    dependsOn: dependsOn as Prisma.InputJsonValue,
  };
  if (d.id) await prisma.gameConfigStep.update({ where: { id: d.id }, data });
  else {
    const dupe = await prisma.gameConfigStep.findFirst({ where: { gameId: d.gameId, key: d.key } });
    if (dupe) return { ok: false, error: "A step with that key already exists for this game." };
    await prisma.gameConfigStep.create({ data: { ...data, gameId: d.gameId } });
  }
  revalidatePath(`/admin/games/${d.gameId}`);
  return { ok: true };
}

export async function deleteStep(stepId: string, gameId: string): Promise<ActionResult> {
  await requireAdmin();
  await prisma.gameConfigStep.delete({ where: { id: stepId } });
  revalidatePath(`/admin/games/${gameId}`);
  return { ok: true };
}

const planSchema = z.object({
  gameId: z.string().min(1),
  productId: z.string().min(1),
  priceDollars: z.string().default(""),
  popular: z.coerce.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

export async function saveGamePlan(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = planSchema.safeParse({
    gameId: formData.get("gameId"),
    productId: formData.get("productId"),
    priceDollars: formData.get("priceDollars"),
    popular: formData.get("popular") === "on",
    sortOrder: formData.get("sortOrder"),
  });
  if (!parsed.success) return { ok: false, error: "Pick a plan." };
  const d = parsed.data;
  const priceCents = d.priceDollars.trim() === "" ? null : Math.round(parseFloat(d.priceDollars) * 100);
  if (priceCents !== null && (!Number.isFinite(priceCents) || priceCents < 0)) {
    return { ok: false, error: "Invalid price." };
  }
  await prisma.gamePlan.upsert({
    where: { gameId_productId: { gameId: d.gameId, productId: d.productId } },
    update: { priceCents, popular: d.popular, sortOrder: d.sortOrder, active: true },
    create: { gameId: d.gameId, productId: d.productId, priceCents, popular: d.popular, sortOrder: d.sortOrder },
  });
  revalidatePath(`/admin/games/${d.gameId}`);
  return { ok: true };
}

export async function setGamePlanActive(gamePlanId: string, active: boolean, gameId: string): Promise<ActionResult> {
  await requireAdmin();
  await prisma.gamePlan.update({ where: { id: gamePlanId }, data: { active } });
  revalidatePath(`/admin/games/${gameId}`);
  return { ok: true };
}

export async function deleteGamePlan(gamePlanId: string, gameId: string): Promise<ActionResult> {
  await requireAdmin();
  await prisma.gamePlan.delete({ where: { id: gamePlanId } });
  revalidatePath(`/admin/games/${gameId}`);
  return { ok: true };
}

export async function saveBillingDiscounts(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const periods = ["month", "quarter", "semiannual", "annual"];
  for (const p of periods) {
    const raw = String(formData.get(`discount_${p}`) ?? "0").trim();
    const pct = Math.min(90, Math.max(0, parseFloat(raw) || 0));
    await prisma.setting.upsert({
      where: { key: `billing.discount.${p}` },
      update: { value: String(pct) },
      create: { key: `billing.discount.${p}`, value: String(pct) },
    });
  }
  revalidatePath("/admin/games");
  return { ok: true };
}

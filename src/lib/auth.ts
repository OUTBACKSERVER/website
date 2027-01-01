import "server-only";
import { io } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes } from "crypto";
import argon2 from "argon2";
import { prisma } from "@/lib/prisma";
import type { Session, User, UserRole } from "@/generated/prisma/client";

const SESSION_COOKIE = "obs_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14;
const COOKIE_DOMAIN = process.env.COOKIE_DOMAIN; // e.g. ".outbackservers.xyz" for SSO across subdomains

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export async function createSession(userId: string) {
  const h = await headers();
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await prisma.session.create({
    data: {
      token,
      userId,
      ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined,
      userAgent: h.get("user-agent")?.slice(0, 255) ?? undefined,
      expiresAt,
    },
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: expiresAt,
    path: "/",
    ...(COOKIE_DOMAIN ? { domain: COOKIE_DOMAIN } : {}),
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.updateMany({ where: { token, revokedAt: null }, data: { revokedAt: new Date() } });
  }
  store.delete(SESSION_COOKIE);
}

export async function getSession(): Promise<{ session: Session; user: User } | null> {
  await io();
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { token }, include: { user: true } });
  if (!session || session.revokedAt || session.expiresAt < new Date()) return null;
  if (session.user.status !== "ACTIVE") return null;
  return { session, user: session.user };
}

export async function requireUser(): Promise<User> {
  const ctx = await getSession();
  if (!ctx) redirect("/login");
  return ctx.user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (user.role !== "ADMIN") redirect("/dashboard");
  return user;
}

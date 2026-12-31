import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { readFileSync } from "fs";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function pgSsl() {
  const host = new URL(process.env.DATABASE_URL!).hostname;
  if (["localhost", "127.0.0.1", "::1"].includes(host)) return false;
  if (process.env.DATABASE_CA_CERT_PATH) {
    return { ca: readFileSync(process.env.DATABASE_CA_CERT_PATH, "utf8"), rejectUnauthorized: true };
  }
  if (process.env.PGSSL_INSECURE === "true") return { rejectUnauthorized: false };
  return undefined;
}

function createClient() {
  const url = new URL(process.env.DATABASE_URL!);
  url.searchParams.delete("sslmode");
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: url.toString(), ssl: pgSsl(), max: Number(process.env.PG_POOL_MAX ?? 5) }),
  });
}

export const prisma = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

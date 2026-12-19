import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL ?? "",
  });

  return new PrismaClient({ adapter });
}

// In dev, discard stale cached client if schema was regenerated with new models.
const cached = globalForPrisma.prisma;
const isStale =
  cached !== undefined &&
  (typeof (cached as unknown as Record<string, unknown>).user === "undefined" ||
    typeof (cached as unknown as Record<string, unknown>).match === "undefined");

export const prisma = !cached || isStale ? createPrismaClient() : cached;

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

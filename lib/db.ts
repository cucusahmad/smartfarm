import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client.ts";

const cache = globalThis as typeof globalThis & { prisma?: PrismaClient };
const connectionString = process.env.DATABASE_URL;
const schema = connectionString ? new URL(connectionString).searchParams.get("schema") ?? undefined : undefined;

export const db = cache.prisma ?? new PrismaClient({
  adapter: new PrismaPg({ connectionString }, { schema }),
});

if (process.env.NODE_ENV !== "production") cache.prisma = db;

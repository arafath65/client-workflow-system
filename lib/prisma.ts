import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const databaseUrl = new URL(process.env.DATABASE_URL!);

const adapter = new PrismaMariaDb({
  host: databaseUrl.hostname,
  port: Number(databaseUrl.port) || 3306,
  user: databaseUrl.username,
  password: decodeURIComponent(databaseUrl.password),
  database: databaseUrl.pathname.replace("/", ""),
  connectionLimit: 5,
  acquireTimeout: 30_000,
  connectTimeout: 10_000,
  idleTimeout: 300,

  allowPublicKeyRetrieval: true,
});

// The dev server can retain a client from before a schema change.
const cachedClient = globalForPrisma.prisma;
export const prisma = cachedClient?.companyProfile && cachedClient?.paymentReceipt
  ? cachedClient
  : new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
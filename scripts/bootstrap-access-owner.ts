import { prisma } from "@/lib/prisma";

async function main() {
  const db = new URL(process.env.DATABASE_URL ?? "");
  if (db.protocol !== "mysql:" || !["localhost", "127.0.0.1", "[::1]"].includes(db.hostname)
    || db.pathname !== "/client_workflow_db") {
    throw new Error("This bootstrap is only for the local client_workflow_db.");
  }
  const [flag, username, ...extra] = process.argv.slice(2);
  if (flag !== "--username" || !username || extra.length > 0) throw new Error("Supply --username and the exact existing username.");
  await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { username }, select: { id: true, username: true, isOwner: true } });
    if (!user || user.username !== username) throw new Error("No exact username match.");
    if (user.isOwner) return;
    if (await tx.user.count({ where: { isOwner: true } })) throw new Error("An owner already exists. Bootstrap refused.");
    await tx.user.update({ where: { id: user.id }, data: { isOwner: true }, select: { id: true } });
    await tx.auditLog.create({ data: { userId: user.id, module: "ACCESS", action: "BOOTSTRAP_OWNER",
      entity: "User", entityId: user.id, description: "Initialized owner access using the local bootstrap command." } });
  }, { isolationLevel: "Serializable" });
  console.log("Owner access is configured for the selected account.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Unable to bootstrap access.");
  process.exitCode = 1;
}).finally(async () => { await prisma.$disconnect(); });

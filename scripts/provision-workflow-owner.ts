
import { readFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

async function provision() {
  const db = new URL(process.env.DATABASE_URL ?? "");
  const [flag, username, database, ...extra] = process.argv.slice(2);
  if (flag !== "--create" || extra.length || !/^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/.test(username ?? "")
    || !/^workflow_[a-z0-9_]{1,40}$/.test(database ?? "")
    || db.protocol !== "mysql:" || db.pathname !== "/" + database) {
    throw new Error("Supply --create, an owner username, and the exact dedicated workflow_ database name.");
  }
  if (process.stdin.isTTY) throw new Error("Pipe the initial password via standard input; do not pass it as an argument.");
  const password = readFileSync(0, "utf8").replace(/\r?\n$/, "");
  if (password.length < 12 || Buffer.byteLength(password, "utf8") > 72 || /[\r\n\0]/.test(password)) {
    throw new Error("Use a password of at least 12 characters and at most 72 UTF-8 bytes.");
  }
  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.$transaction(async (tx) => {
    if (await tx.user.count() !== 0) throw new Error("This database already has users. Initial owner setup refused.");
    const user = await tx.user.create({ data: { username, passwordHash, isOwner: true }, select: { id: true } });
    await tx.auditLog.create({
      data: { userId: user.id, module: "ACCESS", action: "BOOTSTRAP_OWNER", entity: "User",
        entityId: user.id, description: "Provisioned the initial Workflow owner for this agency." },
    });
  }, { isolationLevel: "Serializable" });
  console.log("Initial owner access is configured.");
}

provision().catch((error: unknown) => {
  console.error(error instanceof Error && !("code" in error) ? error.message : "Unable to provision the owner. Check the selected agency database and permissions.");
  process.exitCode = 1;
}).finally(async () => { await prisma.$disconnect(); });

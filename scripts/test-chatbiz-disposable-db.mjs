import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { parse } from "dotenv";
import mariadb from "mariadb";
import { POST } from "../app/api/integrations/chatbiz/enquiries/route.ts";

const configRoot = process.env.CHATBIZ_BASE_CHECKOUT;
if (!configRoot) throw Error("Set CHATBIZ_BASE_CHECKOUT to the original local checkout");
function localConfig() {
  for (const name of [".env.local", ".env"]) {
    const p = join(configRoot, name);
    if (!existsSync(p)) continue;
    try {
      const url = new URL(parse(readFileSync(p)).DATABASE_URL);
      if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && url.pathname === "/client_workflow_db") return url;
    } catch {}
  }
  throw Error("No eligible loopback-only Workflow fixture connection");
}
const base = localConfig();
const name = "cbz_fixture_" + randomBytes(7).toString("hex");
assert.match(name, /^cbz_fixture_[a-f0-9]{14}$/);
const connection = await mariadb.createConnection({
  host: base.hostname.replace(/^\[|\]$/g, ""), port: Number(base.port) || 3306,
  user: decodeURIComponent(base.username), password: decodeURIComponent(base.password),
  connectTimeout: 3500, multipleStatements: true,
});
let scratchCreated = false;
let prisma;
try {
  await connection.query("CREATE DATABASE `" + name + "` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
  scratchCreated = true;
  for (const table of ["follow_ups", "users", "access_role_assignments", "audit_logs"]) {
    await connection.query("CREATE TABLE `" + name + "`.`" + table + "` LIKE `client_workflow_db`.`" + table + "`");
  }
  await connection.query("USE `" + name + "`");
  const migration = readFileSync(new URL("../prisma/migrations/20261215002000_chatbiz_enquiry_intake/migration.sql", import.meta.url), "utf8");
  await connection.query(migration);
  base.pathname = "/" + name;
  process.env.DATABASE_URL = base.toString();
  process.env.CHATBIZ_WEBHOOK_SECRET = randomBytes(32).toString("base64url");
  ({prisma} = await import("../lib/prisma.ts"));
  const data = { enquiry_id: "wamid.fixture-1==", conversation_id: "fictional-1", channel: "whatsapp", customer_name: "Test Customer",
    whatsapp_number: "94770000000", service: "Birth certificate translation to English" };
  const post = (patch = {}) => POST(new Request("https://example.invalid/api/integrations/chatbiz/enquiries", {
    method: "POST",
    headers: {"Content-Type":"application/json","X-Chatbiz-Secret":process.env.CHATBIZ_WEBHOOK_SECRET},
    body: JSON.stringify({...data,...patch}),
  }));
  const counts = async () => {
    const [r] = await connection.query("SELECT (SELECT COUNT(*) FROM follow_ups) AS leads,(SELECT COUNT(*) FROM audit_logs) AS audit,(SELECT COUNT(*) FROM chatbiz_enquiry_receipts) AS receipts");
    return [Number(r.leads), Number(r.audit), Number(r.receipts)];
  };
  // Same ID concurrently and once more later: one lead and one attributed event.
  const results = await Promise.all([post(), post(), post()]);
  assert.deepEqual(results.map(r=>r.status), [200, 200, 200]);
  assert.deepEqual(await counts(), [1, 1, 1]);
  const [lead] = await connection.query("SELECT status,source,phone,whatsapp,name,service FROM follow_ups");
  assert.deepEqual([lead.status,lead.source,lead.phone,lead.whatsapp,lead.name,lead.service],
    ["NEW","WHATSAPP_MESSAGE","+94770000000","+94770000000","Test Customer",data.service]);
  const [audit] = await connection.query("SELECT a.action,u.username,u.loginDisabled FROM audit_logs a JOIN users u ON u.id=a.userId");
  assert.deepEqual([audit.action,audit.username,Number(audit.loginDisabled)], ["CREATE","integration.chatbiz",1]);
  await connection.query("UPDATE follow_ups SET deletedAt=CURRENT_TIMESTAMP(3)");
  assert.equal((await post()).status,200);
  assert.deepEqual(await counts(),[1,1,1]);
  // A second enquiry in the same conversation is still a separate lead.
  assert.equal((await post({enquiry_id:"wamid.fixture-2=="})).status,200);
  assert.deepEqual(await counts(),[2,2,2]);
  // Failed audit attribution rolls back the claim and lead for the failed attempt.
  await connection.query("UPDATE users SET loginDisabled=0 WHERE username='integration.chatbiz'");
  assert.equal((await post({enquiry_id:"wamid.fixture-failure=="})).status,503);
  assert.deepEqual(await counts(),[2,2,2]);
  console.log("CHATBIZ_DISPOSABLE_MYSQL_VERIFIED: concurrent retries, archived retry, separate enquiries and failure rollback");
} catch (error) {
  if (error instanceof assert.AssertionError) {
    console.error("CHATBIZ_DISPOSABLE_MYSQL_ASSERTION_FAILED",String(error.operator));
  } else {
    console.error("CHATBIZ_DISPOSABLE_MYSQL_BLOCKED", error?.code ?? error?.name ?? "unknown");
  }
  process.exitCode = 1;
} finally {
  try { if(prisma)await prisma.$disconnect(); } finally {
    try {
      if(scratchCreated) {
        assert.match(name,/^cbz_fixture_[a-f0-9]{14}$/);
        await connection.query("DROP DATABASE `" + name + "`");
        console.log("CHATBIZ_DISPOSABLE_MYSQL_CLEANED");
      }
    } finally { await connection.end(); }
  }
}

import test from "node:test";
import assert from "node:assert/strict";
import { createChatBizWebhook } from "../lib/chatbiz-webhook";
import { saveChatBizEnquiryInTransaction } from "../lib/chatbiz-store";
import type { Prisma } from "../generated/prisma/client";
import type { ChatBizEnquiry } from "../lib/chatbiz-webhook";

const secret = "fixture_secret_only_" + "x".repeat(24);
const data = { enquiry_id: "wamid.fixture==", conversation_id: "48213", customer_name: "Test Customer",
  whatsapp_number: "94770000000", service: "Birth certificate translation to English", channel: "whatsapp" };
const post = (value: unknown = data, auth = secret) => new Request("https://example.invalid/api/integrations/chatbiz/enquiries", {
  method: "POST", headers: { "Content-Type": "application/json", "X-Chatbiz-Secret": auth }, body: JSON.stringify(value),
});

test("authenticates and maps the agreed payload without guessing a customer identity", async () => {
  const events: ChatBizEnquiry[] = [];
  const handler = createChatBizWebhook({ secret: () => secret, save: async x => { events.push(x); } });
  assert.equal((await handler(post(data, "wrong"))).status, 401);
  assert.equal(events.length, 0);
  const result = await handler(post());
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { success: true });
  assert.equal(result.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(events[0].values, { name: data.customer_name, phone: "+94770000000", whatsapp: "+94770000000", service: data.service, email: null, source: "WHATSAPP_MESSAGE" });
  assert.match(events[0].eventKey, /^[a-f0-9]{64}$/);
  assert.equal(events[0].conversationId, "48213");
  assert.equal((await handler(post({ ...data, customer_name: "" }))).status, 200);
  assert.equal(events[1].values.name, "WhatsApp enquiry");
  assert.equal(events[1].eventKey, events[0].eventKey);
  assert.equal((await handler(post({ ...data, enquiry_id: "wamid.new==" }))).status, 200);
  assert.notEqual(events[2].eventKey, events[0].eventKey);
});

test("rejects unsupported or excessive input before database access; disabled and failed saves are retryable", async () => {
  let attempts = 0;
  const handler = createChatBizWebhook({ secret: () => secret, save: async () => { attempts++; throw new Error("private db detail"); } });
  assert.equal((await createChatBizWebhook({ secret: () => undefined, save: async () => { attempts++; } })(post())).status, 503);
  for (const patch of [{ enquiry_id: "" }, { channel: "email" }, { service: "" }, { whatsapp_number: "bad" }]) {
    assert.equal((await handler(post({ ...data, ...patch }))).status, 400);
  }
  assert.equal((await handler(post({ ...data, other: "x".repeat(9000) }))).status, 413);
  assert.equal(attempts, 0);
  const failed = await handler(post());
  assert.equal(failed.status, 503);
  assert.equal(JSON.stringify(await failed.json()).includes("private db detail"), false);
  assert.equal(attempts, 1);
});

test("stores one lead and one audit entry on a repeated receipt without using a human account", async () => {
  const events: ChatBizEnquiry[] = [];
  await createChatBizWebhook({ secret: () => secret, save: async x => { events.push(x); } })(post());
  const calls: string[] = [];
  let saved: number | null = null;
  const tx = {
    $executeRaw: async (sql: TemplateStringsArray, ...params: unknown[]) => {
      const query = sql.join("?");
      if (query.includes("INSERT INTO")) { assert.match(query, /ON DUPLICATE KEY UPDATE/); calls.push("claim"); return 1; }
      assert.match(query, /follow_up_id IS NULL/);
      saved = Number(params[0]); calls.push("finish"); return 1;
    },
    $queryRaw: async (sql: TemplateStringsArray) => { assert.match(sql.join("?"), /FOR UPDATE/); return [{ follow_up_id: saved }]; },
    user: { findFirst: async (input: {where: {loginDisabled: boolean, isOwner: boolean}}) => {
      assert.equal(input.where.loginDisabled, true); assert.equal(input.where.isOwner, false); return { id: 99 };
    } },
    followUp: { create: async (input: {data: {status: string}}) => { assert.equal(input.data.status, "NEW"); calls.push("lead"); return { id: 123 }; } },
    auditLog: { create: async (input: {data: {userId: number}}) => { assert.equal(input.data.userId, 99); calls.push("audit"); } },
  } as unknown as Prisma.TransactionClient;
  await saveChatBizEnquiryInTransaction(tx, events[0]);
  await saveChatBizEnquiryInTransaction(tx, events[0]);
  assert.deepEqual(calls, ["claim","lead","audit","finish","claim"]);
});

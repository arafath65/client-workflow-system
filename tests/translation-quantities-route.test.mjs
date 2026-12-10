import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const data = (source) => "data:text/javascript," + encodeURIComponent(source);
const mocks = {
  "next/server": data("export const NextRequest = Request; export const NextResponse = Response;"),
  "@/lib/business-access": data("export const authorizeBusinessApi = async () => null; export const getBusinessActor = async () => ({});"),
  "@/lib/access-policy": data("export const permits = () => true;"),
  "@/lib/prisma": data("export const prisma = globalThis.translationTestDb;"),
  "@/lib/audit": data("export const getSessionUserId = async () => 501; export const writeAuditLog = async () => {};"),
  "@/lib/follow-ups": data("export const validId = Number; export class FollowUpError extends Error {}; export const failFollowUp = error => {throw error}; export const writeFollowUpAudit = async () => {};"),
  "@/generated/prisma/client": data("export const TaskStatus = {PENDING:'PENDING'};"),
  "@/lib/translation-quantities": new URL("../lib/translation-quantities.ts", import.meta.url).href,
};
registerHooks({resolve(specifier, context, nextResolve) {
  return Object.hasOwn(mocks, specifier) ? {url:mocks[specifier], shortCircuit:true} : nextResolve(specifier, context);
}});

let writes;
let workflowMode = "DOCUMENT_BASED";
const capture = (key) => async ({data}) => {
  writes[key].push(data);
  return {id: writes[key].length, ...data};
};
globalThis.translationTestDb = {
  client: {findUnique: async () => ({id: 7, status: true, name: "Sample"})},
  workflowTemplate: {findFirst: async () => ({
    id: 1, name: "Translation", trackingMode: workflowMode,
    steps: [{id: 11, subTasks: [{id: 12}]}],
  })},
  documentType: {findMany: async () => [{id: 1, name: "Birth Certificate", languages: [
    {languageId: 1, price: "1500.00", language: {name: "English"}},
    {languageId: 2, price: "2000.00", language: {name: "German"}},
  ]}]},
  $transaction: async (callback) => {
    writes.transactions++;
    return callback({
      followUp: {
        findUnique: async () => ({id: 4, status: "ACCEPTED", clientId: 7, transferredAt: new Date(), fileId: null, client: {status: true}}),
        updateMany: async ({data}) => { writes.enquiries.push(data); return {count: 1}; },
      },
      clientFile: {findUnique: async () => null, create: capture("files")},
      fileWorkflow: {create: capture("workflows")},
      fileWorkflowDocument: {create: capture("documents")},
      workflowTask: {create: capture("tasks")},
      fileWorkflowSubTask: {createMany: capture("subtasks")},
      auditLog: {create: capture("audit")},
    });
  },
};
const { POST } = await import("../app/api/files/route.ts");
const reset = () => (writes = {transactions:0, enquiries:[], files:[], workflows:[], documents:[], tasks:[], subtasks:[], audit:[]});
const call = (languages, overrides) => POST(new Request("http://fixture.invalid/api/files", {
  method: "POST",
  body: JSON.stringify({
    clientId: 7, followUpId: 4, workflowTemplateId: 1,
    fileNumberType: "CUSTOM", fileNumber: "TEST-TRANSLATION",
    discountAmount: "250.00",
    documents: [{documentTypeId: 1, languages}], ...overrides,
  }),
}));

test("Follow-up route snapshots configured rates, saves each translation and applies the discount once", async () => {
  reset();
  const response = await call([{languageId:1, quantity:2, price:"0.01"}, {languageId:2, quantity:1}]);
  assert.equal(response.status, 201, await response.text());
  assert.equal(writes.transactions, 1);
  assert.deepEqual(writes.documents.map(d => d.baseAmount), ["1500.00", "1500.00", "2000.00"]);
  assert.deepEqual(writes.tasks.map(task => task.fileWorkflowDocumentId), [1,2,3]);
  assert.equal(writes.subtasks.length, 3);
  assert.equal(writes.workflows[0].baseAmount, "5000.00");
  assert.equal(writes.workflows[0].finalAmount, "4750.00");
  assert.equal(writes.enquiries[0].status, "CONVERTED");
});

test("old clients default to one and invalid quantities cannot start a write transaction", async () => {
  reset();
  assert.equal((await call([{languageId:1}])).status, 201);
  assert.equal(writes.documents.length, 1);
  reset();
  for (const languages of [
    [{languageId:1, quantity:0}], [{languageId:1, quantity:1.5}],
    [{languageId:1, quantity:50}, {languageId:2, quantity:1}],
    [{languageId:1, quantity:2}, {languageId:1, quantity:2}],
    [{languageId:9, quantity:1}],
  ]) assert.equal((await call(languages)).status, 400);
  assert.equal(writes.transactions, 0);
});

test("standard service keeps its original workflow-level quantity and amount", async () => {
  reset();
  workflowMode = "STANDARD";
  try {
    const response = await call([], {quantity:3, baseAmount:"1500.00", discountAmount:"0"});
    assert.equal(response.status, 201, await response.text());
    assert.equal(writes.workflows[0].quantity, 3);
    assert.equal(writes.workflows[0].finalAmount, "4500.00");
    assert.equal(writes.documents.length, 0);
  } finally { workflowMode = "DOCUMENT_BASED"; }
});

import type { Prisma } from "@/generated/prisma/client";

export class FileLifecycleError extends Error {
  constructor(message: string, public readonly status = 409) { super(message); }
}

export async function ensureWorkOpen(tx: Prisma.TransactionClient, id: number) {
  const file = await tx.clientFile.findUnique({ where: { id }, select: { status: true, closedAt: true, deliveredOn: true, deliveryReadyAt: true } });
  if (!file) throw new FileLifecycleError("Job file not found.", 404);
  if (file.closedAt || file.status === "CANCELLED" || file.deliveredOn || file.deliveryReadyAt) throw new FileLifecycleError("Workflow steps cannot be changed after the job is ready for delivery, delivered or closed.");
  if (file.status === "OPEN") throw new FileLifecycleError("Start work on this job file before updating workflow steps.");
}

export async function startFileWork(tx: Prisma.TransactionClient, id: number, ids: number[], now: Date) {
  const next = await tx.clientFile.updateMany({ where: { id, status: "OPEN", closedAt: null }, data: { status: "IN_PROGRESS" } });
  if (next.count !== 1) return false;
  await tx.fileWorkflow.updateMany({ where: { id: { in: ids }, status: "NOT_STARTED" }, data: { status: "IN_PROGRESS", startedAt: now } });
  await tx.fileWorkflowDocument.updateMany({ where: { fileWorkflowId: { in: ids }, status: "NOT_STARTED" }, data: { status: "IN_PROGRESS", startedAt: now } });
  const tasks = await tx.workflowTask.findMany({ where: { fileWorkflowId: { in: ids }, status: "PENDING" },
    select: { id: true, fileWorkflowId: true, fileWorkflowDocumentId: true },
    orderBy: [{ workflowStep: { stepNumber: "asc" } }, { id: "asc" }] });
  const seen = new Set<string>();
  const first = tasks.filter((t) => { const key = t.fileWorkflowId + ":" + (t.fileWorkflowDocumentId ?? 0);
    if (seen.has(key)) return false; seen.add(key); return true; }).map((t) => t.id);
  await tx.workflowTask.updateMany({ where: { id: { in: first } }, data: { status: "ACTIVE", startedAt: now } });
  await tx.fileWorkflowSubTask.updateMany({ where: { workflowTaskId: { in: first }, status: "PENDING" }, data: { status: "ACTIVE" } });
  return true;
}

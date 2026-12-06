import { authorizeBusinessApi } from "@/lib/business-access";
import { cancellableFileWhere } from "@/lib/file-cancellation";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { Prisma } from "@/generated/prisma/client";
import { NextRequest, NextResponse } from "next/server";

type RouteContext = { params: Promise<{ id: string }> };

const blocked = "Only files with no recorded payments and no work started can be cancelled.";

function fail(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

async function parseFileId(params: RouteContext["params"]) {
  const id = Number((await params).id);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const denied = await authorizeBusinessApi("/api/files/:id/cancel", "GET");
  if (denied) return denied;
  const id = await parseFileId(params);
  if (id === null) return fail("Invalid file ID.", 400);

  try {
    const file = await prisma.clientFile.findUnique({ where: { id }, select: { id: true, status: true } });
    if (!file) return fail("Client file not found.", 404);
    const eligible = await prisma.clientFile.findFirst({
      where: { id, ...cancellableFileWhere }, select: { id: true },
    });
    if (!eligible) return fail(blocked, 409);
    return NextResponse.json({ success: true, ...file });
  } catch (error) {
    console.error("Load cancellation details error:", error);
    return fail("Unable to load cancellation details.", 500);
  }
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  const denied = await authorizeBusinessApi("/api/files/:id/cancel", "POST");
  if (denied) return denied;
  const id = await parseFileId(params);
  if (id === null) return fail("Invalid file ID.", 400);

  const body = await request.json().catch(() => null);
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (!reason) return fail("Cancellation reason is required.", 400);
  if (reason.length > 1000) return fail("Cancellation reason is too long.", 400);
  if ((body.settlement !== undefined && body.settlement !== "NO_PAYMENT") ||
      body.transferTargetClientFileId != null) {
    return fail("Cancellation does not refund or transfer payments.", 400);
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const file = await tx.clientFile.findUnique({
        where: { id },
        select: { fileNumber: true, client: { select: { name: true } } },
      });
      if (!file) return { status: "missing" as const };

      const updated = await tx.clientFile.updateMany({
        where: { id, ...cancellableFileWhere },
        data: {
          status: "CANCELLED",
          cancelledAt: new Date(),
          cancellationReason: reason,
          cancellationSettlement: "NO_PAYMENT",
          cancellationSettlementAmount: 0,
          cancellationTransferTargetFileId: null,
        },
      });
      if (updated.count !== 1) return { status: "blocked" as const };

      const tasks = await tx.workflowTask.findMany({
        where: { fileWorkflow: { clientFileId: id }, status: "PENDING" },
        select: { id: true },
      });
      if (tasks.length) {
        const ids = tasks.map((task) => task.id);
        await tx.taskHistory.createMany({
          data: ids.map((taskId) => ({
            workflowTaskId: taskId,
            oldStatus: "PENDING",
            newStatus: "CANCELLED",
            remarks: "Task cancelled because client file was cancelled.",
          })),
        });
        await tx.fileWorkflowSubTask.updateMany({
          where: { workflowTaskId: { in: ids }, status: "PENDING" },
          data: { status: "CANCELLED" },
        });
        await tx.workflowTask.updateMany({
          where: { id: { in: ids } }, data: { status: "CANCELLED" },
        });
      }
      await tx.paymentInstallment.updateMany({
        where: { clientFileId: id, status: { in: ["PENDING", "PARTIALLY_PAID", "PAID"] } },
        data: { status: "CANCELLED" },
      });
      await tx.fileWorkflow.updateMany({
        where: { clientFileId: id, status: "NOT_STARTED" }, data: { status: "CANCELLED" },
      });
      await tx.fileWorkflowDocument.updateMany({
        where: { fileWorkflow: { clientFileId: id }, status: "NOT_STARTED" },
        data: { status: "CANCELLED" },
      });
      await tx.calendarEvent.updateMany({
        where: { clientFileId: id, status: "SCHEDULED" }, data: { status: "CANCELLED" },
      });
      return { status: "cancelled" as const, file };
    }, { isolationLevel: "Serializable" });

    if (result.status === "missing") return fail("Client file not found.", 404);
    if (result.status === "blocked") return fail(blocked, 409);

    await writeAuditLog({
      module: "FILES",
      action: "CANCEL",
      entity: "CLIENT_FILE",
      entityId: id,
      description: `Client file ${result.file.fileNumber} cancelled.`,
      metadata: {
        fileNumber: result.file.fileNumber,
        clientName: result.file.client.name,
        reason,
        settlement: "NO_PAYMENT",
        settlementAmount: 0,
        transferTargetFileId: null,
      },
    });
    return NextResponse.json({ success: true, message: "Client file cancelled successfully." });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return fail("File details changed. Review the file and try again.", 409);
    }
    console.error("Cancel file error:", error);
    return fail("Unable to cancel client file.", 500);
  }
}

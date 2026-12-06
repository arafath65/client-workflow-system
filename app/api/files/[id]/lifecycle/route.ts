import { NextResponse } from "next/server";
import { authorizeBusinessApi } from "@/lib/business-access";
import { getSessionUserId } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { fileBilling } from "@/lib/file-billing";
import { FileLifecycleError, startFileWork } from "@/lib/file-lifecycle";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await authorizeBusinessApi("/api/files/:id/lifecycle", "PATCH");
  if (denied) return denied;
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) return NextResponse.json({ message: "Invalid job file." }, { status: 400 });
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "Sign in to continue." }, { status: 401 });
  const body: unknown = await request.json().catch(() => null);
  const action = body && typeof body === "object" && "action" in body ? body.action : null;
  if (action !== "start" && action !== "close") return NextResponse.json({ message: "Choose a valid file action." }, { status: 400 });
  try {
    await prisma.$transaction(async (tx) => {
      const file = await tx.clientFile.findUnique({
        where: { id },
        select: { status: true, closedAt: true, deliveredOn: true,
          fileWorkflows: { select: { id: true, finalAmount: true } }, charges: { select: { totalAmount: true } },
          payments: { select: { status: true, amount: true, refunds: { select: { amount: true } } } } },
      });
      if (!file) throw new FileLifecycleError("Job file not found.", 404);
      if (file.closedAt) throw new FileLifecycleError("This job file is already closed.");
      const bill = fileBilling(file);
      const now = new Date();
      if (action === "start") {
        if (file.status !== "OPEN") throw new FileLifecycleError("This job file is not waiting to start.");
        if (Math.round(bill.totalAmount * 100) > 0 && Math.round(bill.totalPaid * 100) <= 0) {
          throw new FileLifecycleError("Record a cleared advance payment before starting work.");
        }
        const started = await startFileWork(tx, id, file.fileWorkflows.map(({ id }) => id), now);
        if (!started) throw new FileLifecycleError("The job changed. Refresh and try again.");
      } else {
        if (file.status !== "COMPLETED" || !file.deliveredOn) throw new FileLifecycleError("Complete and deliver this job before closing the file.");
        if (Math.round(bill.outstanding * 100) > 0) throw new FileLifecycleError("This file must stay open while a payment balance is outstanding.");
        const next = await tx.clientFile.updateMany({ where: { id, status: "COMPLETED", closedAt: null }, data: { closedAt: now } });
        if (next.count !== 1) throw new FileLifecycleError("The job changed. Refresh and try again.");
      }
      await tx.auditLog.create({ data: { userId, module: "FILES", entity: "CLIENT_FILE", entityId: id,
        action: action === "start" ? "START_WORK" : "CLOSE_FILE",
        description: action === "start" ? "Work started on the job file." : "Delivered job file closed with no outstanding balance." } });
    }, { isolationLevel: "Serializable" });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof FileLifecycleError) return NextResponse.json({ message: error.message }, { status: error.status });
    if (error && typeof error === "object" && "code" in error && error.code === "P2034") return NextResponse.json({ message: "The job changed. Refresh and try again." }, { status: 409 });
    console.error("File lifecycle request failed", error);
    return NextResponse.json({ message: "Could not update the job file." }, { status: 500 });
  }
}

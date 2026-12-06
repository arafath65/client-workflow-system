import { NextResponse } from "next/server";
import { authorizeBusinessApi, getBusinessActor } from "@/lib/business-access";
import { permits } from "@/lib/access-policy";
import { fileBilling } from "@/lib/file-billing";
import { getSessionUserId } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { callbackDate, failFollowUp, field, FollowUpError, validId } from "@/lib/follow-ups";
import { officeDay } from "@/lib/follow-up-labels";
import { deliveryMethods } from "@/lib/delivery-labels";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const id = validId((await params).id);
    const denied = await authorizeBusinessApi("/api/files/" + id + "/delivery", "PATCH");
    if (denied) return denied;
    const userId = await getSessionUserId();
    if (!userId) throw new FollowUpError("Sign in to continue.", 401);
    const body = await request.json();
    const action = body?.action;
    if (action !== "ready" && action !== "deliver") throw new FollowUpError("Choose a delivery action.");
    const sent = action === "deliver" ? callbackDate(body.deliveredOn) : null;
    const method = action === "deliver" && typeof body.method === "string" && Object.hasOwn(deliveryMethods, body.method)
      ? body.method as keyof typeof deliveryMethods : null;
    const reference = action === "deliver" && body.reference ? field(body.reference, "Handover or courier reference", 160) : null;
    const handedBy = action === "deliver" ? field(body.handedBy, "Handed over by", 160) : null;
    if (action === "deliver" && (!sent || sent.toISOString().slice(0, 10) > officeDay() || !method)) {
      throw new FollowUpError("Choose a valid delivery date and method.");
    }
    if (method === "COURIER" && !reference) throw new FollowUpError("Enter the courier tracking reference.");

    const accessActor = action === "deliver" ? await getBusinessActor() : null;
    const canViewBalance = !!accessActor && permits(accessActor, "finance.payments.view");
    const result = await prisma.$transaction(async (tx) => {
      const [file, actor] = await Promise.all([
        tx.clientFile.findUnique({ where: { id }, select: { status: true, deliveredOn: true, deliveryReadyAt: true, closedAt: true,
          fileWorkflows: { select: { finalAmount: true } }, charges: { select: { totalAmount: true } },
          payments: { select: { amount: true, status: true, refunds: { select: { amount: true } } } },
          followUp: { select: { id: true } } } }),
        tx.user.findUnique({ where: { id: userId }, select: { username: true } }),
      ]);
      if (!file) throw new FollowUpError("Job file not found.", 404);
      if (!actor) throw new FollowUpError("Sign in to continue.", 401);
      if (file.status !== "COMPLETED" || file.deliveredOn || file.closedAt) throw new FollowUpError("Only a completed, undelivered job can be updated.", 409);
      if (action === "ready" && file.deliveryReadyAt) throw new FollowUpError("This job is already ready for delivery.", 409);
      if (action === "deliver" && !file.deliveryReadyAt) throw new FollowUpError("Mark the job ready for delivery first.", 409);
      const bill = action === "deliver" ? fileBilling(file) : null;
      const hasOutstanding = bill !== null && Math.round(bill.outstanding * 100) > 0;
      const totals = bill && canViewBalance ? {
        totalAmount: bill.totalAmount.toFixed(2), totalPaid: bill.totalPaid.toFixed(2), outstanding: bill.outstanding.toFixed(2),
      } : null;
      const confirmationKey = totals
        ? [totals.totalAmount, totals.totalPaid, totals.outstanding].join(":")
        : "balance-remains";
      if (hasOutstanding && body.balanceConfirmation !== confirmationKey) {
        return { success: false as const, requiresBalanceConfirmation: true, confirmationKey, totals };
      }
      const updated = await tx.clientFile.updateMany({
        where: { id, status: "COMPLETED", closedAt: null, deliveredOn: null, deliveryReadyAt: file.deliveryReadyAt },
        data: action === "ready" ? { deliveryReadyAt: new Date() } : {
          deliveredOn: sent, deliveryMethod: method, deliveryReference: reference, deliveryHandedBy: handedBy, deliveryRecordedBy: actor.username,
        },
      });
      if (updated.count !== 1) throw new FollowUpError("The job changed. Refresh and try again.", 409);
      const auditAction = action === "ready" ? "DELIVERY_READY" : "DELIVERED";
      const description = method ? "Delivery confirmed via " + deliveryMethods[method] + "." : "Job marked ready for delivery.";
      const metadata = JSON.stringify({ fileId: id, deliveredOn: sent, method, handedBy, reference, ...(bill ? { deliveredWithOutstanding: hasOutstanding } : {}) });
      await tx.auditLog.create({ data: { userId, module: "FILE_DELIVERY", entity: "CLIENT_FILE", entityId: id, action: auditAction, description, metadata } });
      if (file.followUp) await tx.auditLog.create({ data: { userId, module: "FOLLOW_UP_DELIVERY", entity: "FOLLOW_UP",
        entityId: file.followUp.id, action: auditAction, description, metadata } });
      return { success: true as const, hasOutstanding };
    }, { isolationLevel: "Serializable" });
    return NextResponse.json(result, { status: result.success ? 200 : 409 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2034") {
      return failFollowUp(new FollowUpError("The job changed while saving delivery. Please try again.", 409));
    }
    return failFollowUp(error);
  }
}

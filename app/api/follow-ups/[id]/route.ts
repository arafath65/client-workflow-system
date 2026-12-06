import { NextResponse } from "next/server";
import { authorizeBusinessApi, getBusinessActor } from "@/lib/business-access";
import { permits } from "@/lib/access-policy";
import { getSessionUserId } from "@/lib/audit";
import type { PermissionKey } from "@/lib/access-catalog";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { FOLLOW_UP, callbackDate, convertClient, enquiryFields, enquiryService, failFollowUp, field, FollowUpError, validId, writeFollowUpAudit } from "@/lib/follow-ups";
import { dispatchMethods, editableStatuses, officeDay, protectedEnquiryActions, statuses } from "@/lib/follow-up-labels";

const requirements = {
  edit: "followups.edit", status: "followups.edit", assign: "followups.assign",
  transfer: "followups.convert", quote: "followups.edit", invoice: "finance.payments.create",
  schedule: "followups.contact", note: "followups.contact", contact: "followups.contact",
} as const satisfies Record<string, PermissionKey>;

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const id = validId((await params).id);
    const denied = await authorizeBusinessApi("/api/follow-ups/" + id, "PATCH");
    if (denied) return denied;
    const [actor, userId] = await Promise.all([getBusinessActor(), getSessionUserId()]);
    if (!actor || !userId) throw new FollowUpError("Sign in to continue.", 401);
    const body = await request.json();
    if (!body || typeof body !== "object" || typeof body.action !== "string" || !Object.hasOwn(requirements, body.action)) throw new FollowUpError("Choose an action.");
    const action = body.action as keyof typeof requirements;
    if (!permits(actor, requirements[action])) throw new FollowUpError("You do not have permission for this action.", 403);
    const transferred = await prisma.$transaction(async (tx) => {
      const row = await tx.followUp.findUnique({ where: { id } });
      if (!row) throw new FollowUpError("Enquiry not found.", 404);
      if (row.deletedAt) throw new FollowUpError("Deleted enquiries are read-only.", 409);
      if (action === "transfer") {
        if (!permits(actor, "clients.view")) throw new FollowUpError("You do not have permission to transfer this enquiry.", 403);
        if (row.status !== "ACCEPTED" || row.fileId) throw new FollowUpError("Accept the enquiry before transferring it.", 409);
        const selected = body.clientId == null || body.clientId === "" ? null : validId(body.clientId);
        if (row.transferredAt && row.clientId) {
          if (selected !== null && selected !== row.clientId) throw new FollowUpError("This enquiry already has a linked client.", 409);
          return row.clientId;
        }
        const client = await convertClient(tx, id, selected, permits(actor, "clients.create"), userId);
        const saved = await tx.followUp.updateMany({ where: { id, status: "ACCEPTED", fileId: null, transferredAt: null, updatedAt: row.updatedAt },
          data: { clientId: client.id, transferredAt: new Date() } });
        if (saved.count !== 1) throw new FollowUpError("This enquiry changed. Refresh and try again.", 409);
        await writeFollowUpAudit(tx, userId, id, "TRANSFER", "Accepted enquiry transferred to the client profile.", { clientId: client.id });
        return client.id;
      }
      if (action === "invoice" && (!permits(actor, "followups.edit") || !permits(actor, "files.view") || !permits(actor, "finance.payments.view"))) {
        throw new FollowUpError("You do not have permission to record invoice dispatch.", 403);
      }
      if (row.status === "CONVERTED" && action !== "note" && action !== "contact" && action !== "invoice") {
        throw new FollowUpError("This enquiry has already been converted.", 409);
      }
      let changes: Prisma.FollowUpUncheckedUpdateManyInput | null = null;
      let log: { action: string; description: string; metadata?: Record<string, unknown> };
      switch (action) {
        case "edit": {
          const selection = await enquiryService(tx, body, row.workflowTemplateId);
          const values = { ...enquiryFields({ ...body, service: selection.service, email: body.email === undefined ? row.email : body.email, whatsapp: body.whatsapp === undefined ? row.whatsapp : body.whatsapp }), workflowTemplateId: selection.workflowTemplateId };
          const fields = (Object.keys(values) as (keyof typeof values)[]).filter((key) => values[key] !== row[key]);
          if (!fields.length) return;
          changes = values;
          log = { action: "UPDATE", description: "Updated enquiry details.", metadata: { fields } };
          break;
        }
        case "status": {
          const next = editableStatuses.find((status) => status === body.status);
          if (!next) throw new FollowUpError("Choose a valid status.");
          const closes = next === "CLOSED" || next === "REJECTED";
          if (row.status === next) return;
          changes = { status: next, ...(closes ? { callbackOn: null } : {}) };
          log = { action: "STATUS_CHANGE", description: statuses[row.status] + " → " + statuses[next] + ".", metadata: { from: row.status, to: next, ...(closes && row.callbackOn ? { clearedCallback: row.callbackOn } : {}) } };
          break;
        }
        case "quote":
        case "invoice": {
          const label = action === "quote" ? "Quotation" : "Invoice";
          if (action === "quote" && (row.status === "REJECTED" || row.status === "CLOSED")) throw new FollowUpError("Reopen this enquiry before recording a quotation.", 409);
          if (action === "invoice" && (!row.fileId || row.status !== "CONVERTED")) throw new FollowUpError("Create the job file before recording an invoice.", 409);
          const sent = callbackDate(body.sentOn);
          if (!sent || sent.toISOString().slice(0, 10) > officeDay()) throw new FollowUpError("Choose today or an earlier sent date.");
          const method = dispatchMethods.find((choice) => choice === body.method);
          if (!method) throw new FollowUpError("Select how it was sent.");
          const reference = body.reference === "" || body.reference === undefined ? null : field(body.reference, "Reference", 120);
          const from = action === "quote" ? row.quoteSentOn : row.invoiceSentOn;
          const next = action === "quote" && (row.status === "NEW" || row.status === "CONTACTED") ? "QUOTE_SENT" : row.status;
          changes = action === "quote" ? { quoteSentOn: sent, status: next } : { invoiceSentOn: sent };
          log = { action: action === "quote" ? "QUOTATION_SENT" : "INVOICE_SENT",
            description: label + " sent via " + method + " on " + sent.toISOString().slice(0, 10) + ".",
            metadata: { method, reference, fromSentOn: from, sentOn: sent, ...(next !== row.status ? { from: row.status, to: next } : {}) } };
          break;
        }
        case "assign": {
          const staffId = body.staffId === null || body.staffId === "" ? null : validId(body.staffId);
          if (row.assignedStaffId === staffId) return;
          const staff = staffId === null ? null : await tx.staff.findFirst({ where: { id: staffId, status: true }, select: { name: true } });
          if (staffId !== null && !staff) throw new FollowUpError("Select an active staff member.");
          changes = { assignedStaffId: staffId };
          log = { action: "ASSIGN", description: staff ? "Assigned to " + staff.name + "." : "Removed staff assignment.", metadata: { from: row.assignedStaffId, to: staffId } };
          break;
        }
        case "schedule": {
          if (row.status === "CLOSED" || row.status === "REJECTED") throw new FollowUpError("Reopen the enquiry before scheduling a callback.", 409);
          const date = callbackDate(body.callbackOn);
          if (row.callbackOn?.getTime() === date?.getTime()) return;
          changes = { callbackOn: date };
          log = { action: "RESCHEDULE", description: date ? "Callback scheduled for " + date.toISOString().slice(0, 10) + "." : "Cleared the callback.", metadata: { from: row.callbackOn, to: date } };
          break;
        }
        case "note":
          log = { action: "NOTE", description: "Added a note.", metadata: { note: field(body.note, "Note", 4000) } };
          break;
        case "contact": {
          if (!["Phone call", "WhatsApp", "WhatsApp call", "WhatsApp message", "Email", "In person"].includes(body.method)) throw new FollowUpError("Select a contact method.");
          if (body.outcome !== "Reached" && body.outcome !== "No answer" && body.outcome !== "Message sent") throw new FollowUpError("Select an outcome.");
          const note = typeof body.note === "string" && body.note.trim() ? field(body.note, "Note", 4000) : null;
          const reached = body.outcome !== "No answer";
          changes = { ...(reached && row.status === "NEW" ? { status: "CONTACTED" as const } : {}),
            ...(body.completeCallback === true ? { callbackOn: null } : {}) };
          if (!Object.keys(changes).length) changes = null;
          log = { action: "CONTACT", description: body.method + ": " + body.outcome + ".", metadata: { note, clearedCallback: body.completeCallback === true ? row.callbackOn : null, ...(reached && row.status === "NEW" ? { from: "NEW", to: "CONTACTED" } : {}) } };
        }
      }
      if (changes) {
        const saved = await tx.followUp.updateMany({ where: { id, updatedAt: row.updatedAt, status: row.status }, data: changes });
        if (saved.count !== 1) throw new FollowUpError("This enquiry changed. Refresh and try again.", 409);
      }
      await writeFollowUpAudit(tx, userId, id, log.action, log.description, log.metadata);
    }, action === "transfer" ? { isolationLevel: "Serializable" } : undefined);
    return NextResponse.json({ success: true, ...(transferred ? { clientId: transferred } : {}) });
  } catch (error) { return failFollowUp(error); }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const id = validId((await params).id);
    const denied = await authorizeBusinessApi("/api/follow-ups/" + id, "DELETE");
    if (denied) return denied;
    const userId = await getSessionUserId();
    if (!userId) throw new FollowUpError("Sign in to continue.", 401);

    await prisma.$transaction(async (tx) => {
      const row = await tx.followUp.findUnique({ where: { id } });
      if (!row) throw new FollowUpError("Enquiry not found.", 404);
      if (row.deletedAt || row.status !== "NEW" || row.clientId || row.fileId || row.transferredAt || row.quoteSentOn) {
        throw new FollowUpError("Only new, unlinked enquiries that have not been followed up can be deleted.", 409);
      }
      const progressed = await tx.auditLog.findFirst({
        where: { module: FOLLOW_UP, entity: "FOLLOW_UP", entityId: id, action: { in: [...protectedEnquiryActions] } },
        select: { id: true },
      });
      if (progressed) throw new FollowUpError("This enquiry already has follow-up activity. Close it instead.", 409);
      const saved = await tx.followUp.updateMany({
        where: { id, status: "NEW", clientId: null, fileId: null, transferredAt: null, quoteSentOn: null, deletedAt: null, updatedAt: row.updatedAt },
        data: { deletedAt: new Date(), callbackOn: null },
      });
      if (saved.count !== 1) throw new FollowUpError("The enquiry changed. Refresh and try again.", 409);
      await writeFollowUpAudit(tx, userId, id, "DELETE", "Moved enquiry #" + id + " to Deleted enquiries.", { previousCallback: row.callbackOn });
    }, { isolationLevel: "Serializable" });
    return NextResponse.json({ success: true });
  } catch (error) { return failFollowUp(error); }
}

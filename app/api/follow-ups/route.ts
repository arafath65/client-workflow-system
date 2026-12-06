import { NextResponse } from "next/server";
import { authorizeBusinessApi, getBusinessActor } from "@/lib/business-access";
import { permits } from "@/lib/access-policy";
import { getSessionUserId } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { callbackDate, enquiryFields, enquiryService, failFollowUp, field, FollowUpError, validId, writeFollowUpAudit } from "@/lib/follow-ups";

export async function POST(request: Request) {
  const denied = await authorizeBusinessApi("/api/follow-ups", "POST");
  if (denied) return denied;
  try {
    const [actor, userId] = await Promise.all([getBusinessActor(), getSessionUserId()]);
    if (!actor || !userId) throw new FollowUpError("Sign in to continue.", 401);
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new FollowUpError("Invalid request.");
    const clientId = body.clientId == null || body.clientId === "" ? null : validId(body.clientId);
    if (clientId && !permits(actor, "clients.view")) throw new FollowUpError("You do not have permission to link a customer.", 403);
    const assignedStaffId = body.staffId == null || body.staffId === "" ? null : validId(body.staffId);
    const callbackOn = callbackDate(body.callbackOn);
    const note = body.note == null || (typeof body.note === "string" && !body.note.trim()) ? undefined : field(body.note, "Note", 4000);
    if (assignedStaffId && !permits(actor, "followups.assign")) throw new FollowUpError("You cannot assign staff.", 403);
    if ((callbackOn || note) && !permits(actor, "followups.contact")) throw new FollowUpError("You cannot schedule callbacks or add notes.", 403);
    const id = await prisma.$transaction(async (tx) => {
      const linked = clientId ? await tx.client.findFirst({ where: { id: clientId, status: true }, select: { name: true } }) : null;
      if (clientId && !linked) throw new FollowUpError("Choose an active customer.");
      const selection = await enquiryService(tx, body);
      const values = enquiryFields({ ...body, service: selection.service, ...(linked ? { name: linked.name } : {}) });
      const staff = assignedStaffId === null ? null : await tx.staff.findFirst({ where: { id: assignedStaffId, status: true }, select: { name: true } });
      if (assignedStaffId && !staff) throw new FollowUpError("Select an active staff member.");
      const enquiry = await tx.followUp.create({ data: { ...values, clientId, workflowTemplateId: selection.workflowTemplateId, assignedStaffId, callbackOn }, select: { id: true } });
      await writeFollowUpAudit(tx, userId, enquiry.id, "CREATE", "Enquiry received.", { source: values.source, clientId, workflowTemplateId: selection.workflowTemplateId });
      if (staff) await writeFollowUpAudit(tx, userId, enquiry.id, "ASSIGN", "Assigned to " + staff.name + ".", { staffId: assignedStaffId });
      if (callbackOn) await writeFollowUpAudit(tx, userId, enquiry.id, "RESCHEDULE", "Callback scheduled for " + callbackOn.toISOString().slice(0, 10) + ".", { callbackOn });
      if (note) await writeFollowUpAudit(tx, userId, enquiry.id, "NOTE", "Added a note.", { note });
      return enquiry.id;
    });
    return NextResponse.json({ success: true, id }, { status: 201 });
  } catch (error) { return failFollowUp(error); }
}

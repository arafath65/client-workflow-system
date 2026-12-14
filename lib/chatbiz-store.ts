import type { Prisma } from "@/generated/prisma/client";
import type { ChatBizEnquiry } from "@/lib/chatbiz-webhook";
import { writeFollowUpAudit } from "@/lib/follow-ups";

export const chatBizAuditAccount = "integration.chatbiz";
export const chatBizDisabledPassword = "!CHATBIZ_NO_LOGIN";

export async function saveChatBizEnquiryInTransaction(tx: Prisma.TransactionClient, enquiry: ChatBizEnquiry) {
  // The unique insert acquires the same row lock for concurrent retries.
  await tx.$executeRaw`
    INSERT INTO chatbiz_enquiry_receipts (event_key, conversation_ref)
    VALUES (${enquiry.eventKey}, ${enquiry.conversationId})
    ON DUPLICATE KEY UPDATE event_key = event_key
  `;
  const saved = await tx.$queryRaw<Array<{ follow_up_id: number | null }>>`
    SELECT follow_up_id FROM chatbiz_enquiry_receipts WHERE event_key = ${enquiry.eventKey} FOR UPDATE
  `;
  if (saved.length !== 1) throw new Error("ChatBiz receipt missing");
  if (saved[0].follow_up_id !== null) return;
  const actor = await tx.user.findFirst({
    where: { username: chatBizAuditAccount, passwordHash: chatBizDisabledPassword, loginDisabled: true, isOwner: false, staffId: null, accessRoles: { none: {} } },
    select: { id: true },
  });
  if (!actor) throw new Error("ChatBiz audit actor not configured");
  const lead = await tx.followUp.create({ data: { ...enquiry.values, status: "NEW" }, select: { id: true } });
  await writeFollowUpAudit(tx, actor.id, lead.id, "CREATE", "Enquiry received from ChatBiz.", { source: "WHATSAPP_MESSAGE", integration: "ChatBiz" });
  const updated = await tx.$executeRaw`
    UPDATE chatbiz_enquiry_receipts SET follow_up_id = ${lead.id}
    WHERE event_key = ${enquiry.eventKey} AND follow_up_id IS NULL
  `;
  if (updated !== 1) throw new Error("ChatBiz receipt update failed");
}

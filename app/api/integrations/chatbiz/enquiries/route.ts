import { createChatBizWebhook } from "@/lib/chatbiz-webhook";
import { saveChatBizEnquiryInTransaction } from "@/lib/chatbiz-store";

export const runtime = "nodejs";

export const POST = createChatBizWebhook({
  secret: () => process.env.CHATBIZ_WEBHOOK_SECRET,
  save: async (enquiry) => {
    const { prisma } = await import("@/lib/prisma");
    await prisma.$transaction(tx => saveChatBizEnquiryInTransaction(tx, enquiry), { maxWait: 2500, timeout: 7000 });
  },
  onFailure: () => console.warn("ChatBiz enquiry could not be saved"),
});

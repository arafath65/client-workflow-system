import { prisma } from "@/lib/prisma";

type Snapshot = {
  company: { name: string; address: string | null; phone: string | null; whatsapp: string | null; email: string | null; website: string | null };
  clientName: string; fileNumber: string; service: string;
  total: string; paid: string; outstanding: string;
};
export const receiptMethods = { CASH: "Cash", CARD: "Card", BANK_TRANSFER: "Bank transfer", CHEQUE: "Cheque" };
export const formatReceiptDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Colombo" });
export const formatReceiptAmount = new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR", currencyDisplay: "code" });

export function paymentReceiptNumber(id: number) {
  return "RCPT-" + String(id).padStart(6, "0");
}

export async function readPaymentReceipt(id: string, { withWhatsapp = false }: { withWhatsapp?: boolean } = {}) {
  if (!/^[1-9][0-9]{0,9}$/.test(id) || Number(id) > 2147483647) return null;
  const paymentId = Number(id);
  const receipt = await prisma.paymentReceipt.findUnique({
    where: { paymentId },
    include: { payment: { select: {
      clientFileId: true, amount: true, paidAt: true, paymentMethod: true, referenceNo: true, status: true,
      refunds: { select: { amount: true } },
    } } },
  });
  if (!receipt) return null;
  const payment = receipt.payment;
  const refunded = payment.status === "REFUNDED" && !payment.refunds.length
    ? Number(payment.amount) : payment.refunds.reduce((sum, refund) => sum + Number(refund.amount), 0);
  const notice = payment.status === "CANCELLED" ? "Reversed payment. This receipt is no longer valid."
    : refunded > 0 ? "Refund recorded: " + formatReceiptAmount.format(refunded) + ". Amounts below are from the original receipt."
      : payment.status !== "CLEARED" ? "Payment is no longer cleared. This receipt is for reference only." : null;
  const clientFile = withWhatsapp ? await prisma.clientFile.findUnique({
    where: { id: payment.clientFileId }, select: { client: { select: { whatsapp: true } } },
  }) : null;
  return { ...receipt, snapshot: receipt.snapshot as unknown as Snapshot, receiptNumber: paymentReceiptNumber(paymentId),
    notice, whatsapp: clientFile?.client.whatsapp ?? null };
}

export function receiptContacts(company: Snapshot["company"]) {
  return [company.phone ? "Phone: " + company.phone : "", company.whatsapp ? "WhatsApp: " + company.whatsapp : "",
    company.email ?? "", company.website ?? ""].filter(Boolean);
}

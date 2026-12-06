import { existsSync } from "node:fs";
import { join } from "node:path";
import PDFDocument from "pdfkit";
import { authorizeBusinessApi } from "@/lib/business-access";
import { formatReceiptAmount as money, formatReceiptDay as day, readPaymentReceipt, receiptContacts, receiptMethods } from "@/lib/payment-receipt";

export const runtime = "nodejs";
const api = "/api/payments/receipts/:id/download";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await authorizeBusinessApi(api, "GET");
  if (denied) return denied;

  try {
    const receipt = await readPaymentReceipt((await params).id);
    if (!receipt) return Response.json({ message: "Receipt not found." }, { status: 404, headers });
    const doc = new PDFDocument({ size: "A4", margin: 48, info: { Title: "Payment Receipt " + receipt.receiptNumber } });
    const parts: Buffer[] = [];
    const buffer = new Promise<Buffer>((resolve, reject) => {
      doc.on("data", (chunk: Buffer) => parts.push(chunk));
      doc.once("end", () => resolve(Buffer.concat(parts)));
      doc.once("error", reject);
    });
    // Prevent an unhandled stream rejection if drawing fails before doc.end().
    void buffer.catch(() => undefined);

    const { company, clientName, fileNumber, service, total, paid, outstanding } = receipt.snapshot;
    const { payment } = receipt;
    const fontPaths = [
      process.env.RECEIPT_PDF_FONT,
      process.env.WINDIR ? join(process.env.WINDIR, "Fonts", "Nirmala.ttf") : undefined,
      "/usr/share/fonts/truetype/noto/NotoSansTamil-Regular.ttf",
      "/usr/share/fonts/truetype/noto/NotoSansSinhala-Regular.ttf",
    ];
    const [unicode, windows, tamil, sinhala] = fontPaths.map((path) => path && existsSync(path) ? path : undefined);
    const draw = (value: string, size: number, color = "#172922", bold = false) => {
      let font = bold ? "Helvetica-Bold" : "Helvetica";
      if (/[^\u0000-\u00ff]/u.test(value)) {
        font = unicode ?? windows ?? (/[\u0b80-\u0bff]/u.test(value) ? tamil : /[\u0d80-\u0dff]/u.test(value) ? sinhala : undefined) ?? font;
      }
      doc.font(font).fontSize(size).fillColor(color).text(value, { lineGap: 2 });
    };
    if (receipt.logo) {
      doc.image(Buffer.from(receipt.logo), 48, 48, { fit: [110, 60] });
      doc.y = 117;
    }
    draw(company.name, 22, "#14543f", true);
    if (company.address) draw(company.address, 10, "#48534f");
    for (const line of receiptContacts(company)) draw(line, 10, "#48534f");
    doc.moveDown(0.8);
    doc.moveTo(48, doc.y).lineTo(doc.page.width - 48, doc.y).lineWidth(1.5).strokeColor("#14543f").stroke();
    doc.moveDown(0.7);
    draw("Payment Receipt", 18, "#14543f", true);
    draw(receipt.receiptNumber + "  |  Issued " + day.format(receipt.issuedAt), 10, "#48534f");
    doc.moveDown(0.9);
    if (receipt.notice) { draw(receipt.notice, 10, "#984a12", true); doc.moveDown(0.5); }
    const details = [
      ["Customer", clientName], ["Job file", fileNumber], ["Service", service],
      ["Paid on", day.format(payment.paidAt)], ["Payment method", receiptMethods[payment.paymentMethod]],
      ...(payment.referenceNo ? [["Payment reference", payment.referenceNo]] : []),
    ];
    for (const [label, value] of details) { draw(label, 9, "#48534f"); draw(value, 11, "#172922", true); doc.moveDown(0.35); }
    doc.moveDown(0.65);
    draw("Amount received", 10, "#14543f", true);
    draw(money.format(Number(payment.amount)), 22, "#14543f", true);
    doc.moveDown(0.55);
    draw("File total at payment: " + money.format(Number(total)), 10);
    draw("Total paid at payment: " + money.format(Number(paid)), 10);
    draw("Balance after payment: " + money.format(Number(outstanding)), 10, "#14543f", true);

    doc.end();
    const pdf = await buffer;
    return new Response(new Uint8Array(pdf), { headers: {
      ...headers, "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="' + receipt.receiptNumber + '.pdf"',
    } });
  } catch (error) {
    console.error("Payment receipt PDF could not be rendered:", error instanceof Error ? error.name : "Unknown error");
    return Response.json({ message: "Receipt download could not be prepared." }, { status: 500, headers });
  }
}

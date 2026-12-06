import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { authorizeBusinessPage } from "@/lib/business-access";
import { COMPANY_PROFILE_ID, DEFAULT_COMPANY_NAME } from "@/lib/company-profile";
import { prisma } from "@/lib/prisma";
import PrintReceipt from "../../receipts/[id]/PrintReceipt";
import { PAYMENT_SUMMARY_LIMIT, parsePaymentSummaryIds, toPaymentSummaryRow } from "@/lib/payment-summary-print";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Colombo" });
const money = new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR", currencyDisplay: "code" });
const amount = (cents: number) => money.format(cents / 100);
const methodNames = { CASH: "Cash", BANK_TRANSFER: "Bank transfer", CARD: "Card", CHEQUE: "Cheque" };

export default async function PrintedPaymentSummary({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ids?: string | string[] }>;
}) {
  await authorizeBusinessPage("/payments/summary/:id");
  const { id } = await params;
  const fileIds = parsePaymentSummaryIds(id);
  if (!fileIds || fileIds.length !== 1) notFound();
  const [fileId] = fileIds;
  const selected = (await searchParams).ids;
  const ids = parsePaymentSummaryIds(typeof selected === "string" ? selected : "");
  if (!ids) notFound();

  const file = await prisma.clientFile.findUnique({
    where: { id: fileId },
    select: {
      fileNumber: true, title: true, client: { select: { name: true } },
      payments: {
        where: { id: { in: ids }, status: { in: ["CLEARED", "REFUNDED"] } },
        orderBy: [{ paidAt: "asc" }, { id: "asc" }],
        select: { id: true, paidAt: true, amount: true, paymentMethod: true, referenceNo: true, status: true,
          refunds: { select: { amount: true } }, receipt: { select: { paymentId: true } } },
      },
    },
  });
  if (!file) notFound();
  if (file.payments.length !== ids.length) return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-xl font-semibold">Payment selection changed</h1>
      <p className="my-3 text-sm">One or more selected payments are no longer available for this job file. Go back and select them again.</p>
      <Link href={"/files/" + fileId} className="font-semibold text-[#14543f] underline">Back to Job File</Link>
    </main>
  );
  const company = await prisma.companyProfile.findUnique({
    where: { id: COMPANY_PROFILE_ID },
    select: { name: true, address: true, phone: true, whatsapp: true, email: true, website: true, logo: true },
  });
  const logo = company?.logo ? "data:image/png;base64," + Buffer.from(company.logo).toString("base64") : null;
  const contacts = [company?.phone && "Phone: " + company.phone, company?.whatsapp && "WhatsApp: " + company.whatsapp, company?.email, company?.website].filter(Boolean);
  const rows = file.payments.map(toPaymentSummaryRow);
  const totals = rows.reduce((sum, row) => ({
    received: sum.received + row.received,
    refunded: sum.refunded + row.refunded,
    net: sum.net + row.net,
  }), { received: 0, refunded: 0, net: 0 });

  return (
    <main className="min-h-screen bg-[#f6f6f4] px-4 py-6 text-[#171717] print:min-h-0 print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-4xl flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={"/files/" + fileId} className="text-sm font-semibold text-[#14543f] hover:underline">Back to Job File</Link>
        <PrintReceipt />
      </div>
      <article className="mx-auto max-w-4xl rounded-2xl border border-black/10 bg-white p-5 sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0">
        <header className="flex flex-wrap justify-between gap-4 border-b-2 border-[#14543f] pb-4">
          <div>
            {logo && <Image unoptimized src={logo} alt="" width={100} height={65} className="mb-2 h-[65px] w-auto max-w-[160px] object-contain" />}
            <p className="text-xl font-bold text-[#14543f]">{company?.name ?? DEFAULT_COMPANY_NAME}</p>
            {company?.address && <p className="whitespace-pre-line text-xs">{company.address}</p>}
            {contacts.map((contact, index) => <p key={index} className="break-all text-xs">{contact}</p>)}
          </div>
          <div className="sm:text-right">
            <h1 className="text-xl font-bold">Payment Summary</h1>
            <p className="text-sm">Prepared {day.format(new Date())}</p>
          </div>
        </header>
        <div className="my-4 text-sm">
          <p><strong>Customer:</strong> {file.client.name}</p>
          <p><strong>Job file:</strong> {file.fileNumber} · {file.title}</p>
          <p className="mt-2 text-xs text-black/60">Selected payments only ({rows.length} of up to {PAYMENT_SUMMARY_LIMIT} per summary). Not a new payment receipt.</p>
        </div>
        <div className="overflow-x-auto print:overflow-visible">
          <table className="w-full border-collapse text-xs tabular-nums print:table-fixed">
            <thead className="bg-[#f3f9f5] text-[#14543f]">
              <tr>{["Date / Method", "Reference / Receipt", "Received", "Refunded", "Net received"].map((label, i) => <th key={label} scope="col" className={i < 2 ? "p-2 text-left" : "p-2 text-right"}>{label}</th>)}</tr>
            </thead>
            <tbody>{rows.map(row => (
              <tr key={row.id} className="border-b border-black/10 align-top print:break-inside-avoid">
                <td className="p-2">{day.format(row.paidAt)}<br />{methodNames[row.paymentMethod]}</td>
                <td className="break-all p-2">{row.referenceNo || "—"}{row.receipt && <><br />{"RCPT-" + String(row.receipt.paymentId).padStart(6, "0")}</>}</td>
                <td className="p-2 text-right">{amount(row.received)}</td>
                <td className="p-2 text-right">{amount(row.refunded)}</td>
                <td className="p-2 text-right">{amount(row.net)}</td>
              </tr>
            ))}</tbody>
            <tfoot className="border-t-2 border-[#14543f] font-bold">
              <tr><th colSpan={2} scope="row" className="p-2 text-left">Selected totals</th>
                <td className="p-2 text-right">{amount(totals.received)}</td>
                <td className="p-2 text-right">{amount(totals.refunded)}</td>
                <td className="p-2 text-right">{amount(totals.net)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="mt-4 text-xs text-black/60 print:hidden">Choose Save as PDF in the print dialog to share the file on WhatsApp yourself.</p>
      </article>
    </main>
  );
}

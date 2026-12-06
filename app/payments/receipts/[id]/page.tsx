import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { authorizeBusinessPage } from "@/lib/business-access";
import { readPaymentReceipt, receiptContacts, receiptMethods as methods, formatReceiptDay as formatDay, formatReceiptAmount as formatAmount } from "@/lib/payment-receipt";
import ReceiptActions from "../ReceiptActions";
import PrintReceipt from "./PrintReceipt";

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  await authorizeBusinessPage("/payments/receipts/:id");
  const { id } = await params;
  const receipt = await readPaymentReceipt(id, { withWhatsapp: true });
  if (!receipt) notFound();
  const { company, clientName, fileNumber, service, total, paid, outstanding } = receipt.snapshot;
  const { payment, receiptNumber } = receipt;
  const logo = receipt.logo ? "data:image/png;base64," + Buffer.from(receipt.logo).toString("base64") : null;
  const contact = receiptContacts(company);

  return (
    <main className="min-h-screen bg-[#f6f6f4] px-4 py-6 text-[#171717] print:min-h-0 print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-3xl flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={"/files/" + payment.clientFileId} className="text-sm font-semibold text-[#14543f] hover:underline">Back to Job File</Link>
        <ReceiptActions paymentId={receipt.paymentId} whatsapp={receipt.whatsapp} showView={false} />
        <PrintReceipt />
      </div>
      <article className="mx-auto max-w-3xl rounded-2xl border border-black/10 bg-white p-6 sm:p-9 print:max-w-none print:rounded-none print:border-0 print:p-0">
        <header className="flex flex-wrap justify-between gap-5 border-b-2 border-[#14543f] pb-5">
          <div className="min-w-0">
            {logo && <Image unoptimized src={logo} alt="" width={100} height={72} className="mb-2 h-[72px] w-auto max-w-[160px] object-contain" />}
            <p className="break-words text-2xl font-bold text-[#14543f]">{company.name}</p>
            {company.address && <p className="mt-1 whitespace-pre-line break-words text-xs text-black/70">{company.address}</p>}
            {contact.map((line, index) => <p key={index} className="break-all text-xs text-black/70">{line}</p>)}
          </div>
          <div className="sm:text-right">
            <h1 className="text-xl font-bold">Payment Receipt</h1>
            <p className="mt-1 text-sm font-semibold">{receiptNumber}</p>
            <p className="text-xs text-black/65">Issued: {formatDay.format(receipt.issuedAt)}</p>
          </div>
        </header>
        {receipt.notice && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm font-semibold text-amber-900">{receipt.notice}</p>}
        <dl className="mt-5 grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2 print:grid-cols-2">
          <Line label="Customer" value={clientName} />
          <Line label="Job file" value={fileNumber} />
          <Line label="Service" value={service} />
          <Line label="Paid on" value={formatDay.format(payment.paidAt)} />
          <Line label="Payment method" value={methods[payment.paymentMethod]} />
          {payment.referenceNo && <Line label="Payment reference" value={payment.referenceNo} />}
        </dl>
        <div className="mt-6 rounded-xl border border-[#14543f]/25 bg-[#f3f9f5] p-4 print:bg-white">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#14543f]">Amount received</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{formatAmount.format(Number(payment.amount))}</p>
        </div>
        <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3 print:grid-cols-3">
          <Line label="File total at payment" value={formatAmount.format(Number(total))} />
          <Line label="Total paid at payment" value={formatAmount.format(Number(paid))} />
          <Line label="Balance after payment" value={formatAmount.format(Number(outstanding))} />
        </dl>
      </article>
    </main>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0"><dt className="text-xs font-medium text-black/60">{label}</dt><dd className="break-words font-semibold">{value}</dd></div>;
}

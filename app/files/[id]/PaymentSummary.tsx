"use client";

import Link from "next/link";
import { canPrintPayment, PAYMENT_SUMMARY_LIMIT } from "@/lib/payment-summary-print";
import ReceiptActions from "@/app/payments/receipts/ReceiptActions";
import FileEntryDialog from "./FileEntryDialog";
import { useRouter } from "next/navigation";
import { officeDay } from "@/lib/follow-up-labels";

import { confirmAction, requestRefund } from "@/app/components/ActionDialogs";

import ChoiceButtons from "@/app/components/ChoiceButtons";
import ExtraCharges from "./ExtraCharges";
import { FormEvent, useCallback, useEffect, useState } from "react";

type Summary = {
  workflowFees: string;
  extraCharges: string;
  totalAmount: string;
  totalPaid: string;
  outstanding: string;
};

type Payment = {
  id: number;
  amount: string;
  paymentMethod:
    | "CASH"
    | "CARD"
    | "BANK_TRANSFER"
    | "CHEQUE";
  status:
    | "PENDING"
    | "CLEARED"
    | "CANCELLED"
    | "REFUNDED"
    | "RETURNED"
    | "BOUNCED";
  referenceNo: string | null;
  remarks: string | null;
  paidAt: string;
  refunds?: Array<{
    id: number;
    amount: string | number;
    reason: string | null;
    refundedAt: string;
    createdAt: string;
  }>;
  refundedAmount?: string | number;
  remainingRefundable?: string | number;
  displayStatus?: string;
  receipt?: { paymentId: number } | null;
};

type PaymentSummaryProps = {
  onTotalPaidChange?: (value: string | null) => void;
  canRecord: boolean;
  canRefund: boolean;
  canReverse: boolean;
  canAddCharges: boolean;
  fileId: number;
};

export default function PaymentSummary({
  fileId,
  canRecord,
  canRefund,
  canReverse,
  canAddCharges,
  onTotalPaidChange,
}: PaymentSummaryProps) {
  const router = useRouter();
  const [summary, setSummary] =
    useState<Summary | null>(null);

  const [payments, setPayments] = useState<Payment[]>(
    []
  );

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [selectedPrintIds, setSelectedPrintIds] = useState<number[]>([]);
  const [newReceipt, setNewReceipt] = useState<{ id: number; whatsapp: string | null } | null>(null);
  const [showPaymentForm, setShowPaymentForm] =
    useState(false);

  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<
      "CASH" | "CARD" | "BANK_TRANSFER" | "CHEQUE"
    >("BANK_TRANSFER");

  const [reversingPaymentId, setReversingPaymentId] =
    useState<number | null>(null);

  const [paymentFilter, setPaymentFilter] =
    useState<"CLEARED" | "CANCELLED" | "REFUNDED">("CLEARED");

  const [paidAt, setPaidAt] = useState("");
  const [referenceNo, setReferenceNo] =
    useState("");
  const [remarks, setRemarks] = useState("");

  const [error, setError] = useState("");

  // --------------------------------------------------
  // Load payment summary
  // --------------------------------------------------

  const loadPaymentSummary = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `/api/files/${fileId}/payments`,
        {
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            "Unable to load payment summary."
        );
      }

      setSummary(data.summary);
      onTotalPaidChange?.(data.summary.totalPaid);
      setPayments(data.payments ?? []);
    } catch (error) {
      onTotalPaidChange?.(null);
      console.error(
        "Load payment summary error:",
        error
      );

      setError(
        "Unable to load payment information."
      );
    } finally {
      setLoading(false);
    }
  }, [fileId, onTotalPaidChange]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadPaymentSummary();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadPaymentSummary]);

  // --------------------------------------------------
  // Record payment
  // --------------------------------------------------

  const handleSubmit = async (
    e: FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    if (saving) return;

    const cleanAmount = amount.trim();

    if (
      !/^\d+(?:\.\d{1,2})?$/.test(cleanAmount)
    ) {
      setError(
        "Enter a valid payment amount."
      );
      return;
    }

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/files/${fileId}/payments`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: cleanAmount,
            paymentMethod,
            paidAt: paidAt || undefined,
            referenceNo,
            remarks,
            status: "CLEARED",
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        setError(
          data.message ||
            "Unable to record payment."
        );
        return;
      }

      setAmount("");
      setPaymentMethod("BANK_TRANSFER");
      setPaidAt("");
      setReferenceNo("");
      setRemarks("");
      setShowPaymentForm(false);
      setNewReceipt(typeof data.receiptId === "number" ? { id: data.receiptId, whatsapp: typeof data.receiptWhatsapp === "string" ? data.receiptWhatsapp : null } : null);
      if (data.workStarted) router.refresh();

      await loadPaymentSummary();
    } catch (error) {
      console.error(
        "Record payment error:",
        error
      );

      setError(
        "Unable to connect to the server."
      );
    } finally {
      setSaving(false);
    }
  };

  // --------------------------------------------------
  // Helpers
  // --------------------------------------------------

  const printIds = selectedPrintIds.filter((id) => payments.some((payment) => payment.id === id && canPrintPayment(payment.status)));

  const money = (value: string | number) =>
    Number(value).toLocaleString("en-LK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const date = (value: string) =>
    new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(value));

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  if (loading && !summary) {
    return (
      <div className="mt-6 rounded-xl border border-black/10 bg-white p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#f9a800]">
          Payments
        </p>

        <h2 className="mt-1 text-lg font-semibold">
          Payment Summary
        </h2>

        <div className="mt-5 rounded-lg bg-[#fafaf9] p-6 text-center">
          <p className="text-sm text-black/40">
            Loading payment information...
          </p>
        </div>
      </div>
    );
  }

  const handleReversePayment = async (
    paymentId: number,
    amount: string
  ) => {
    const confirmed = (await confirmAction(`Reverse this payment of ${money(amount)}?\n\n` +
        "The payment will remain in history but will no longer count as paid.", "Reverse payment", true));

    if (!confirmed) return;

    setReversingPaymentId(paymentId);
    setError("");

    try {
      const response = await fetch(
        `/api/files/${fileId}/payments`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            paymentId,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        setError(
          data.message ||
            "Unable to reverse payment."
        );
        return;
      }

      await loadPaymentSummary();
    } catch (error) {
      console.error(
        "Reverse payment error:",
        error
      );

      setError(
        "Unable to connect to the server."
      );
    } finally {
      setReversingPaymentId(null);
    }
  };

  const handleRefundPayment = async (payment: Payment) => {
    const previouslyRefunded = Number(
      payment.refundedAmount ??
        (payment.refunds ?? []).reduce(
          (sum, refund) => sum + Number(refund.amount || 0),
          0
        )
    );
    const remainingRefundable = Math.max(
      Number(payment.remainingRefundable ?? Number(payment.amount) - previouslyRefunded),
      0
    );

    if (payment.status !== "CLEARED" || remainingRefundable <= 0) {
      setError("This payment has no remaining refundable amount.");
      return;
    }

    const refund = await requestRefund(remainingRefundable);
    if (!refund) return;
    const { amount: cleanRefundAmount, reason } = refund;

    setReversingPaymentId(payment.id);
    setError("");

    try {
      const response = await fetch(`/api/files/${fileId}/payments`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentId: payment.id,
          action: "REFUND",
          amount: cleanRefundAmount,
          reason,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        setError(data.message || "Unable to record refund.");
        return;
      }

      await loadPaymentSummary();
    } catch (error) {
      console.error("Refund payment error:", error);
      setError("Unable to connect to the server.");
    } finally {
      setReversingPaymentId(null);
    }
  };

  const visiblePayments = payments.filter(
    (payment) => payment.status === paymentFilter
  );

  const totalAmountNumber = Number(summary?.totalAmount ?? 0);
  const totalPaidNumber = Number(summary?.totalPaid ?? 0);
  const outstandingNumber = Number(summary?.outstanding ?? 0);
  const financialStatus =
    totalAmountNumber <= 0
      ? "No Amount Due"
      : outstandingNumber <= 0
        ? "Paid"
        : totalPaidNumber <= 0
          ? "Unpaid"
          : "Partially Paid";
  const financialStatusClass =
    financialStatus === "Paid"
      ? "bg-green-100 text-green-700"
      : financialStatus === "Unpaid"
        ? "bg-red-100 text-red-700"
        : financialStatus === "Partially Paid"
          ? "bg-amber-100 text-amber-800"
          : "bg-black/5 text-black/50";

  return (
    <div className="mt-6 rounded-xl border border-black/10 bg-white p-5">
      {/* Header */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#f9a800]">
            Payments
          </p>

          <h2 className="mt-1 text-lg font-semibold">
            Payment Summary
          </h2>
        </div>

        {canRecord && <button
          type="button"
          onClick={() => {
            setError("");
            setPaymentMethod("BANK_TRANSFER");
            setPaidAt(officeDay());
            setShowPaymentForm(true);
          }}
          className="rounded-lg bg-black px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#f9a800] hover:text-black"
        >
          + Receive Payment
        </button>}
      </div>

      {newReceipt && (
        <div role="status" className="mt-4 flex flex-wrap items-center gap-3 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-900">
          <span>Payment recorded. Receipt is ready.</span>
          <ReceiptActions paymentId={newReceipt.id} whatsapp={newReceipt.whatsapp} />
        </div>
      )}

      {/* Financial status is independent of workflow completion. */}
      {summary && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-black/10 bg-[#fafaf9] px-4 py-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-black/40">
              Payment Status
            </p>
            <p className="mt-1 text-[10px] text-black/45">
              Workflow completion and payment settlement are tracked separately.
            </p>
          </div>
          <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${financialStatusClass}`}>
            {financialStatus}
          </span>
        </div>
      )}

      {/* Summary */}

      {summary && (
        <div className="compact-summary compact-summary-money mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <SummaryItem
            label="Service Fees"
            value={money(
              summary.workflowFees
            )}
          />

          <SummaryItem
            label="Extra Charges"
            value={money(
              summary.extraCharges
            )}
          />

          <SummaryItem
            label="Total Amount"
            value={money(
              summary.totalAmount
            )}
          />

          <SummaryItem
            label="Total Paid"
            value={money(
              summary.totalPaid
            )}
          />

          <SummaryItem
            label="Outstanding"
            value={money(
              summary.outstanding
            )}
            highlight
          />
        </div>
      )}

      {/* Error */}

      {error && !showPaymentForm && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-600">
          {error}
        </div>
      )}

      {/* Payment Form */}

      {canRecord && <FileEntryDialog open={showPaymentForm} saving={saving} title="Receive Payment"
        submitLabel="Save Payment" error={error} onSubmit={handleSubmit}
        onClose={() => { setError(""); setShowPaymentForm(false); }}>
          <div className="grid gap-4 md:grid-cols-2">
            {/* Amount */}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-black/60">
                Payment Amount *
              </label>

              <input
                type="text"
                inputMode="decimal"
                aria-label="Payment amount"
                value={amount}
                onChange={(e) =>
                  setAmount(e.target.value)
                }
                placeholder="0.00"
                className="h-10 w-full rounded-lg border border-black/10 bg-white px-3 text-sm outline-none focus:border-[#f9a800] focus:ring-2 focus:ring-[#f9a800]/10"
              />
            </div>

            {/* Payment Method */}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-black/60">
                Payment Method *
              </label>

              <ChoiceButtons pickerLabel="Payment method"
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(
                    e.target.value as
                      | "CASH"
                      | "CARD"
                      | "BANK_TRANSFER"
                      | "CHEQUE"
                  )
                }
                className="h-10 w-full rounded-lg border border-black/10 bg-white px-3 text-sm outline-none focus:border-[#f9a800] focus:ring-2 focus:ring-[#f9a800]/10"
              >
                <option value="CASH">
                  Cash
                </option>

                <option value="CARD">
                  Card
                </option>

                <option value="BANK_TRANSFER">
                  Bank Transfer
                </option>

                <option value="CHEQUE">
                  Cheque
                </option>
              </ChoiceButtons>
            </div>

            {/* Paid Date */}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-black/60">
                Payment Date
              </label>

              <input
                type="date"
                aria-label="Payment date"
                value={paidAt}
                onChange={(e) =>
                  setPaidAt(e.target.value)
                }
                className="h-10 w-full rounded-lg border border-black/10 bg-white px-3 text-sm outline-none focus:border-[#f9a800] focus:ring-2 focus:ring-[#f9a800]/10"
              />
            </div>

            {/* Reference */}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-black/60">
                Reference No
              </label>

              <input
                type="text"
                aria-label="Reference number"
                value={referenceNo}
                onChange={(e) =>
                  setReferenceNo(
                    e.target.value
                  )
                }
                placeholder="Optional"
                className="h-10 w-full rounded-lg border border-black/10 bg-white px-3 text-sm outline-none focus:border-[#f9a800] focus:ring-2 focus:ring-[#f9a800]/10"
              />
            </div>
          </div>

          {/* Remarks */}

          <div className="mt-4">
            <label className="mb-1.5 block text-xs font-medium text-black/60">
              Remarks
            </label>

            <textarea
              aria-label="Payment remarks"
              value={remarks}
              onChange={(e) =>
                setRemarks(e.target.value)
              }
              rows={3}
              placeholder="Optional payment remarks..."
              className="w-full resize-none rounded-lg border border-black/10 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#f9a800] focus:ring-2 focus:ring-[#f9a800]/10"
            />
          </div>

      </FileEntryDialog>}

      <ExtraCharges
        fileId={fileId}
        canManage={canAddCharges}
        onChanged={loadPaymentSummary}
      />

      {/* Payment History */}

      <div className="mt-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold">
              Payment History
            </h3>

            <p className="mt-1 text-[10px] text-black/35">
              {visiblePayments.length} payment
              {visiblePayments.length === 1 ? "" : "s"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor={`payment-status-filter-${fileId}`}
              className="text-xs font-medium text-black/40"
            >
              Show
            </label>

            <ChoiceButtons pickerLabel="Payment status"
              id={`payment-status-filter-${fileId}`}
              value={paymentFilter}
              onChange={(e) =>
                setPaymentFilter(
                  e.target.value as
                    | "CLEARED"
                    | "REFUNDED"
                    | "CANCELLED"
                )
              }
              className="h-9 rounded-lg border border-black/10 bg-white px-3 text-xs font-medium text-black/70 outline-none transition focus:border-[#f9a800] focus:ring-2 focus:ring-[#f9a800]/10"
            >
              <option value="CLEARED">
                Cleared
              </option>

              <option value="REFUNDED">
                Refunded
              </option>

              <option value="CANCELLED">
                Cancelled
              </option>
            </ChoiceButtons>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
          {printIds.length > 0 ? (
            <>
              <Link href={"/payments/summary/" + fileId + "?ids=" + printIds.join(",")} prefetch={false} target="_blank" rel="noopener"
                className="rounded-lg bg-[#14543f] px-3 py-2 font-semibold text-white">Print Payment Summary</Link>
              <span role="status">{printIds.length} selected across payment filters</span>
              <button type="button" onClick={() => setSelectedPrintIds([])} className="font-medium text-black/65 underline">Clear selection</button>
            </>
          ) : <span className="text-black/55">Select payments to print them together.</span>}
        </div>

        {visiblePayments.length === 0 ? (
          <div className="mt-3 rounded-lg border border-dashed border-black/10 bg-[#fafaf9] p-6 text-center">
            <p className="text-sm text-black/40">
              {paymentFilter === "CLEARED"
                ? "No cleared payments recorded yet."
                : paymentFilter === "REFUNDED"
                  ? "No refunded payments."
                  : "No cancelled payments."}
            </p>
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead>
                <tr className="border-b border-black/10 bg-[#fafaf9]">
                  <th scope="col" className="px-3 py-3 text-[10px] font-semibold uppercase tracking-wider text-black/50">Select</th>
                  <th className="px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-wider text-black/40">
                    Date
                  </th>

                  <th className="px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-wider text-black/40">
                    Method
                  </th>

                  <th className="px-4 py-3 text-right text-[10px] font-semibold uppercase tracking-wider text-black/40">
                    Amount
                  </th>

                  <th className="px-4 py-3 text-right text-[10px] font-semibold uppercase tracking-wider text-black/40">
                    Refunded
                  </th>

                  <th className="px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-wider text-black/40">
                    Reference
                  </th>

                  <th className="px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-wider text-black/40">
                    Status
                  </th>

                  <th className="px-4 py-3 text-right text-[10px] font-semibold uppercase tracking-wider text-black/40">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody>
                {visiblePayments.map((payment) => (
                  <tr
                    key={payment.id}
                    className="border-b border-black/5 last:border-b-0"
                  >
                    <td className="px-3 py-2 text-center">
                      {canPrintPayment(payment.status) && (
                        <label className="inline-flex h-10 w-10 cursor-pointer items-center justify-center">
                          <input type="checkbox" className="h-4 w-4 accent-emerald-700"
                            aria-label={"Select payment of LKR " + money(payment.amount) + " on " + date(payment.paidAt)}
                            checked={printIds.includes(payment.id)} disabled={printIds.length >= PAYMENT_SUMMARY_LIMIT && !printIds.includes(payment.id)}
                            onChange={(event) => {
                              const checked = event.currentTarget.checked;
                              setSelectedPrintIds(ids => checked ? [...new Set([...ids, payment.id])] : ids.filter(id => id !== payment.id));
                            }} />
                        </label>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-black/65">
                      {date(payment.paidAt)}
                    </td>

                    <td className="px-4 py-3 text-xs font-medium">
                      {payment.paymentMethod.replaceAll(
                        "_",
                        " "
                      )}
                    </td>

                    <td className="px-4 py-3 text-right text-sm font-semibold">
                      {money(payment.amount)}
                    </td>

                    <td className="px-4 py-3 text-right text-xs">
                      <p className={`font-semibold ${Number(payment.refundedAmount ?? 0) > 0 ? "text-red-600" : "text-black/35"}`}>
                        {money(payment.refundedAmount ?? 0)}
                      </p>
                      {(payment.refunds ?? []).map((refund) => (
                        <p key={refund.id} className="mt-1 max-w-[190px] text-[10px] leading-4 text-black/40">
                          {date(refund.refundedAt)} · {money(refund.amount)}
                          {refund.reason ? ` — ${refund.reason}` : ""}
                        </p>
                      ))}
                    </td>

                    <td className="px-4 py-3 text-xs text-black/50">
                      {payment.referenceNo ||
                        "—"}
                    </td>

                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-black/[0.05] px-2.5 py-1 text-[10px] font-medium text-black/55">
                        {payment.displayStatus === "PARTIALLY_REFUNDED"
                          ? "Partially Refunded"
                          : payment.status === "REFUNDED"
                            ? "Refunded"
                            : payment.status.replaceAll("_", " ")}
                      </span>
                    </td>

                    <td className="px-4 py-3 text-right">
                      {payment.receipt && <Link href={"/payments/receipts/" + payment.receipt.paymentId} target="_blank" rel="noopener" className="record-action mb-2 inline-flex min-h-11! justify-center whitespace-nowrap rounded-lg bg-[#14543f] px-3 text-white">Receipt</Link>}
                      {payment.status === "CLEARED" ? (
                        <div className="flex flex-col items-end gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
                          {canRefund && Number(payment.remainingRefundable ?? Number(payment.amount) - Number(payment.refundedAmount ?? 0)) > 0 ? (
                            <button
                              type="button"
                              onClick={() => handleRefundPayment(payment)}
                              disabled={reversingPaymentId === payment.id}
                              className="record-action app-red-action min-h-11! min-w-24 whitespace-nowrap"
                            >
                              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 14-5-5 5-5M4 9h10a6 6 0 0 1 0 12h-2" /></svg>
                              {reversingPaymentId === payment.id ? "Processing..." : "Refund"}
                            </button>
                          ) : null}
                          {canReverse && Number(payment.refundedAmount ?? 0) <= 0 ? (
                            <button
                              type="button"
                              onClick={() => handleReversePayment(payment.id, payment.amount)}
                              disabled={reversingPaymentId === payment.id}
                              className="record-action app-red-action min-h-11! min-w-24 whitespace-nowrap"
                            >
                              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 1 2.6 6.4M3 12V5m0 7h7" /></svg>
                              {reversingPaymentId === payment.id ? "Processing..." : "Reverse"}
                            </button>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-[10px] text-black/25">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryItem({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-lg border border-black/10 bg-[#fafaf9] p-4">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-black/35">
        {label}
      </p>

      <p
        className={`mt-2 text-base font-semibold ${
          highlight
            ? "text-[#a66f00]"
            : "text-black"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
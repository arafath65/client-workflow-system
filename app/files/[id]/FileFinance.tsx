"use client";

import { useState, type ComponentProps } from "react";
import FileExpenses from "./FileExpenses";
import PaymentSummary from "./PaymentSummary";

const lkr = new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" });

export default function FileFinance({ payment, expenses }: {
  payment: Omit<ComponentProps<typeof PaymentSummary>, "onTotalPaidChange"> | null;
  expenses: Omit<ComponentProps<typeof FileExpenses>, "showTotalInHeader"> | null;
}) {
  const [totalPaid, setTotalPaid] = useState<string | null>(null);
  const showCards = Boolean(payment && expenses);
  const paidCents = totalPaid === null ? null : Math.round(Number(totalPaid) * 100);
  const expenseCents = Math.round(Number(expenses?.total ?? "0") * 100);
  const profitCents = paidCents === null ? null : paidCents - expenseCents;

  return <>
    {payment && <PaymentSummary {...payment} onTotalPaidChange={showCards ? setTotalPaid : undefined} />}
    {showCards && <dl aria-label="File financial totals" className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
      {[
        { label: "Total Paid", cents: paidCents, hint: "Cleared payments after refunds" },
        { label: "Total Expenses", cents: expenseCents, hint: "Business costs recorded for this file" },
        { label: "Profit", cents: profitCents, hint: "Total paid minus file expenses" },
      ].map(({ label, cents, hint }) => <div key={label} className="min-w-0 rounded-xl border border-black/10 bg-white px-4 py-3">
        <dt className="text-xs font-semibold text-black/65">{label}</dt>
        <dd className={`mt-1 break-words text-lg font-semibold tabular-nums ${label === "Profit" && cents !== null ? (cents < 0 ? "text-red-700" : cents > 0 ? "text-emerald-800" : "") : ""}`}>
          {cents === null ? "Unavailable" : lkr.format(cents / 100)}
        </dd>
        <dd className="mt-1 text-xs text-black/60">{hint}</dd>
      </div>)}
    </dl>}
    {expenses && <FileExpenses {...expenses} showTotalInHeader={!showCards} />}
  </>;
}

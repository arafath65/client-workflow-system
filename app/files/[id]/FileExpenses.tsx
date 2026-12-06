"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import ChoiceButtons from "@/app/components/ChoiceButtons";
import { officeDay } from "@/lib/follow-up-labels";
import FileEntryDialog from "./FileEntryDialog";

type FileExpense = {
  id: number;
  date: string;
  category: string;
  description: string;
  amount: string;
  paymentMethod: string;
  referenceNo: string | null;
};

const methods = {
  CASH: "Cash",
  CARD: "Card",
  BANK_TRANSFER: "Bank Transfer",
  CHEQUE: "Cheque",
} as const;

const categories = ["Attestation", "Submission", "Translation", "Courier", "Other"];
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Colombo" });
const lkr = new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" });
const control = "mt-1 w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm focus:border-[#9a5a06]";

export default function FileExpenses({ fileId, fileNumber, expenses, total, canManage, showTotalInHeader = true }: {
  fileId: number;
  fileNumber: string;
  expenses: FileExpense[];
  total: string;
  canManage: boolean;
  showTotalInHeader?: boolean;
}) {
  const router = useRouter();
  const categoryList = useId();
  const savingLock = useRef(false);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [date, setDate] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage || savingLock.current) return;
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const amount = String(form.amount ?? "").trim();
    if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
      setError("Enter an expense amount greater than zero, with up to two decimal places.");
      return;
    }

    savingLock.current = true;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, amount, clientFileId: fileId }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) throw new Error(result?.message || "Could not save the expense.");
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the expense.");
    } finally {
      savingLock.current = false;
      setSaving(false);
    }
  }

  return <section className="mt-6 rounded-xl border border-black/10 bg-white p-5" aria-label="File expenses">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-base font-semibold">File Expenses</h2>
        <p className="mt-1 text-xs text-black/60">Business costs for this file. These do not change the customer’s balance.</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {showTotalInHeader && <p className="text-sm font-semibold">Total expenses: {lkr.format(Number(total))}</p>}
        {canManage && <button className="record-action app-edit-action px-3" type="button"
          onClick={() => { setDate(officeDay()); setError(""); setOpen(true); }}>+ Add Expense</button>}
      </div>
    </div>

    {expenses.length === 0 ? <p className="mt-4 rounded-lg border border-dashed border-black/10 px-4 py-5 text-sm text-black/60">No expenses recorded for this file.</p> :
      <ul className="mt-4 divide-y divide-black/10 rounded-lg border border-black/10">
        {expenses.map((expense) => <li key={expense.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3">
          <div className="min-w-0">
            <p className="break-words text-sm font-semibold">{expense.description}</p>
            <p className="mt-1 text-xs text-black/60">{expense.category} · {dateFormat.format(new Date(expense.date))} · {methods[expense.paymentMethod as keyof typeof methods] ?? expense.paymentMethod}</p>
            {expense.referenceNo && <p className="mt-1 break-all text-xs text-black/60">Reference: {expense.referenceNo}</p>}
          </div>
          <p className="text-sm font-semibold tabular-nums">{lkr.format(Number(expense.amount))}</p>
        </li>)}
      </ul>}

    {canManage && <FileEntryDialog open={open} saving={saving} title="Add File Expense" submitLabel="Save Expense"
      error={error} onSubmit={save} onClose={() => { if (!savingLock.current) setOpen(false); }}>
      <p className="mb-4 text-sm text-black/65">Recording a business expense for <strong>{fileNumber}</strong>.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">Expense date
          <input className={control} type="date" name="expenseDate" defaultValue={date} required />
        </label>
        <label className="text-sm font-medium">Category
          <input className={control} name="category" list={categoryList} placeholder="e.g. Attestation" maxLength={100} required />
          <datalist id={categoryList}>{categories.map((category) => <option key={category} value={category} />)}</datalist>
        </label>
        <label className="text-sm font-medium sm:col-span-2">Description
          <input className={control} name="description" maxLength={180} required />
        </label>
        <label className="text-sm font-medium">Amount (LKR)
          <input className={control} type="text" inputMode="decimal" name="amount" placeholder="0.00" required />
        </label>
        <div className="text-sm font-medium">
          <p className="mb-1">Payment method</p>
          <ChoiceButtons pickerLabel="Expense payment method" name="paymentMethod" defaultValue="CASH">
            {Object.entries(methods).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </ChoiceButtons>
        </div>
        <label className="text-sm font-medium sm:col-span-2">Reference (optional)
          <input className={control} name="referenceNo" maxLength={150} />
        </label>
        <label className="text-sm font-medium sm:col-span-2">Notes (optional)
          <textarea className={control} name="remarks" rows={2} maxLength={180} />
        </label>
      </div>
    </FileEntryDialog>}
  </section>;
}

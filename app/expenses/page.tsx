import { authorizeBusinessPage } from "@/lib/business-access";
import { permits } from "@/lib/access-policy";
import { prisma } from "@/lib/prisma";
import Navigation from "@/app/components/Navigation";
import ExpenseManager from "@/app/payments/ExpenseManager";

export default async function ExpensesPage() {
  const actor = await authorizeBusinessPage("/expenses");
  const [rows, total] = await Promise.all([
    prisma.expense.findMany({
      orderBy: [{ expenseDate: "desc" }, { id: "desc" }], take: 250,
      select: {
        id: true, expenseDate: true, category: true, description: true, amount: true, paymentMethod: true,
        referenceNo: true, remarks: true, createdBy: { select: { username: true } },
        clientFile: permits(actor, "files.view") ? { select: { id: true, fileNumber: true } } : false,
      },
    }),
    prisma.expense.aggregate({ _sum: { amount: true } }),
  ]);
  return (
    <main className="min-h-screen bg-[#f6f6f4] text-[#171717]">
      <Navigation currentPage="expenses" />
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="workspace-hero"><div className="workspace-hero-copy">
          <p className="uppercase">Finance</p>
          <h1 className="text-3xl font-semibold">Expenses</h1>
        <p className="mb-4 mt-2 text-sm text-black/60">Most recent expenses. The total includes all recorded expenses.</p>
        </div></div>
        <div className="rounded-xl border border-black/10 bg-white">
          <ExpenseManager canManage={permits(actor, "finance.expenses.manage")}
            totalExpenses={Number(total._sum.amount ?? 0)}
            initialExpenses={rows.map(({ createdBy, expenseDate, amount, ...row }) => ({
              ...row, expenseDate: expenseDate.toISOString(), amount: Number(amount), createdByName: createdBy.username,
            }))} />
        </div>
      </section>
    </main>
  );
}

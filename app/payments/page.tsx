import { allowsRoute } from "@/lib/access-routes";
import ChoiceButtons from "@/app/components/ChoiceButtons";
import { authorizeBusinessPage } from "@/lib/business-access";
import { permits } from "@/lib/access-policy";
import { readSessionCookie } from "@/lib/request-session";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import Navigation from "../components/Navigation";
import LogoutButton from "../dashboard/LogoutButton";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import FinanceQuickRange from "./FinanceQuickRange";
import ChartRange from "./ChartRange";
import PaymentHistory from "./PaymentHistory";

type SearchParams = Record<
  string,
  string | string[] | undefined
>;

type DailyCashPoint = { date: string; received: number; expenses: number };

type ReceivableRow = {
  fileId: number;
  clientId: number;
  fileNumber: string;
  title: string;
  clientName: string;
  billed: number;
  paid: number;
  due: number;
  lastPaymentAt: string | null;
};

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const actor = await authorizeBusinessPage("/payments");
  const showExpenses = permits(actor, "finance.expenses.view");
  const canViewFiles = allowsRoute(actor, "/files/:id", "GET");
  // --------------------------------------------------
  // Authentication
  // --------------------------------------------------
  const sessionUser = (await readSessionCookie());

  if (!sessionUser?.value) {
    redirect("/login");
  }

  const userId = Number(sessionUser.value);

  if (!Number.isInteger(userId)) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    select: {
      username: true,
    },
  });

  if (!user) {
    redirect("/login");
  }

  // --------------------------------------------------
  // Date range + filters
  // --------------------------------------------------
  const rawParams = await searchParams;
  const nowColombo = getColomboDateParts(new Date());
  const currentMonthStart = `${nowColombo.year}-${nowColombo.month}-01`;
  const currentMonthEnd = getLastDayOfMonth(
    Number(nowColombo.year),
    Number(nowColombo.month)
  );

  const lastMonth = getPreviousMonth(
    Number(nowColombo.year),
    Number(nowColombo.month)
  );
  const lastMonthStart = `${lastMonth.year}-${pad2(lastMonth.month)}-01`;
  const lastMonthEnd = getLastDayOfMonth(
    lastMonth.year,
    lastMonth.month
  );

  const lastTwelveMonthsStart = getMonthStartYearsAgo(1);
  const lastTwelveMonthsEnd = nowColombo.date;

  const requestedChartRange = getParam(rawParams.chartRange);
  const chartRange = ["last-month", "3-months", "6-months", "1-year", "all"].includes(requestedChartRange)
    ? requestedChartRange : "this-month";
  const chartMonths = chartRange === "3-months" ? 3 : chartRange === "6-months" ? 6 : chartRange === "1-year" ? 12 : 1;
  const chartStartDay = chartRange === "last-month"
    ? lastMonthStart
    : new Date(Date.UTC(Number(nowColombo.year), Number(nowColombo.month) - chartMonths, 1))
        .toISOString().slice(0, 10);
  const chartEndDay = chartRange === "last-month" ? lastMonthEnd : nowColombo.date;
  const chartWindow = chartRange === "all" ? undefined : {
    gte: sriLankaStartOfDay(chartStartDay),
    lt: sriLankaStartOfDay(addDays(chartEndDay, 1)),
  };

  const rawFrom = getParam(rawParams.from);
  const rawTo = getParam(rawParams.to);
  const from = isDateString(rawFrom)
    ? rawFrom
    : currentMonthStart;
  const to = isDateString(rawTo)
    ? rawTo
    : currentMonthEnd;

  const normalizedRange = normalizeDateRange(from, to);
  const rangeStart = sriLankaStartOfDay(normalizedRange.from);
  const rangeEndExclusive = sriLankaStartOfDay(addDays(normalizedRange.to, 1));

  const rawStatus = getParam(rawParams.status);
  const status =
    rawStatus === "CLEARED" ||
    rawStatus === "REFUNDED" ||
    rawStatus === "CANCELLED"
      ? rawStatus
      : "ALL";
  const search = getParam(rawParams.search).trim();

  // --------------------------------------------------
  // Billed uses file creation dates; outstanding is a current, all-date balance.
  // Include delivered files that still have a balance, but never cancelled files.
  const collectibleFiles = await prisma.clientFile.findMany({
    where: { status: { not: "CANCELLED" } },
    select: {
      id: true,
      clientId: true,
      fileNumber: true,
      title: true,
      createdAt: true,
      client: {
        select: {
          id: true,
          name: true,
        },
      },
      fileWorkflows: {
        select: {
          finalAmount: true,
        },
      },
      charges: {
        select: {
          totalAmount: true,
        },
      },
      payments: {
        where: {
          status: {
            in: ["CLEARED", "REFUNDED"],
          },
        },
        select: {
          amount: true,
          status: true,
          paidAt: true,
          refunds: {
            select: {
              amount: true,
              refundedAt: true,
            },
          },
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  // --------------------------------------------------
  // Cleared payments received in selected period
  // --------------------------------------------------
  const periodClearedPayments = await prisma.payment.findMany({
    where: {
      status: {
        in: ["CLEARED", "REFUNDED"],
      },
      paidAt: {
        gte: rangeStart,
        lt: rangeEndExclusive,
      },
    },
    select: {
      id: true,
      amount: true,
      status: true,
      paidAt: true,
    },
    orderBy: {
      paidAt: "asc",
    },
  });

  // --------------------------------------------------
  // Refunded payments in selected period
  // --------------------------------------------------
  // Legacy full refunds were previously represented only by payment.status.
  // New refunds are individual PaymentRefund rows, queried below by refund date.
  const periodRefundedPayments = await prisma.payment.findMany({
    where: {
      status: "REFUNDED",
      refunds: { none: {} },
      paidAt: {
        gte: rangeStart,
        lt: rangeEndExclusive,
      },
    },
    select: {
      id: true,
      amount: true,
      paidAt: true,
    },
    orderBy: {
      paidAt: "asc",
    },
  });

  const periodRefundRows = await prisma.paymentRefund.findMany({
    where: {
      refundedAt: {
        gte: rangeStart,
        lt: rangeEndExclusive,
      },
    },
    select: {
      amount: true,
      refundedAt: true,
    },
    orderBy: {
      refundedAt: "asc",
    },
  });

  // --------------------------------------------------
  // Calculate period expenses from the full ledger, independently of table/search filters.
  const periodExpenseSummary = showExpenses ? await prisma.expense.aggregate({
    where: { expenseDate: { gte: rangeStart, lt: rangeEndExclusive } },
    _sum: { amount: true },
  }) : null;

  // --------------------------------------------------
  // Payment history in selected period
  // --------------------------------------------------
  const transactionPageSize = 20;

  const historyWhere: Prisma.PaymentWhereInput = {
    ...(status === "ALL"
      ? {
          status: {
            in: ["CLEARED", "REFUNDED", "CANCELLED"],
          },
        }
      : {
          status,
        }),
    paidAt: {
      gte: rangeStart,
      lt: rangeEndExclusive,
    },
    ...(search
      ? {
          OR: [
            {
              clientFile: {
                fileNumber: {
                  contains: search,
                },
              },
            },
            {
              clientFile: {
                title: {
                  contains: search,
                },
              },
            },
            {
              clientFile: {
                client: {
                  name: {
                    contains: search,
                  },
                },
              },
            },
            {
              referenceNo: {
                contains: search,
              },
            },
          ],
        }
      : {}),
  };

  const [historyPayments, transactionCount] = await Promise.all([
    prisma.payment.findMany({
      where: historyWhere,
      select: {
        id: true,
        amount: true,
        paymentMethod: true,
        status: true,
        referenceNo: true,
        remarks: true,
        paidAt: true,
        refunds: {
          orderBy: { refundedAt: "desc" },
          select: {
            id: true,
            amount: true,
            reason: true,
            refundedAt: true,
          },
        },
        clientFile: {
          select: {
            id: true,
            fileNumber: true,
            title: true,
            client: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: [
        { paidAt: "desc" },
        { id: "desc" },
      ],
      take: transactionPageSize,
    }),
    prisma.payment.count({
      where: historyWhere,
    }),
  ]);

  // --------------------------------------------------
  // Financial totals
  // --------------------------------------------------
  const fileBalances = collectibleFiles.map((file) => {
    const services = file.fileWorkflows.reduce((sum, service) => sum + Number(service.finalAmount), 0);
    const charges = file.charges.reduce((sum, charge) => sum + Number(charge.totalAmount), 0);
    const billed = roundMoney(services + charges);
    const paid = roundMoney(file.payments.reduce((sum, payment) => sum + netPaidAmount(payment), 0));
    const due = roundMoney(Math.max(billed - paid, 0));
    return { file, billed, paid, due };
  });

  const periodFiles = fileBalances.filter(({ file }) =>
    file.createdAt >= rangeStart && file.createdAt < rangeEndExclusive
  );
  const totalBilled = roundMoney(periodFiles.reduce((sum, { billed }) => sum + billed, 0));

  const totalIncome = roundMoney(
    periodClearedPayments.reduce(
      (sum, payment) => sum + Number(payment.amount),
      0
    )
  );

  const totalRefunded = roundMoney(
    periodRefundedPayments.reduce(
      (sum, payment) => sum + Number(payment.amount),
      0
    ) + periodRefundRows.reduce(
      (sum, refund) => sum + Number(refund.amount),
      0
    )
  );

  const ledgerExpenses = roundMoney(Number(periodExpenseSummary?._sum.amount ?? 0));
  const totalExpenses = roundMoney(ledgerExpenses + totalRefunded);

  const netIncome = roundMoney(totalIncome - totalRefunded);
  const totalProfit = roundMoney(totalIncome - totalExpenses);

  const receivables: ReceivableRow[] = fileBalances
    .flatMap(({ file, billed, paid, due }) => {
      if (due <= 0) return [];
      const clearedPayments = file.payments.filter(
        (payment) => netPaidAmount(payment) > 0
      );

      const lastPaymentAt =
        clearedPayments.length > 0
          ? clearedPayments.reduce(
              (latest, payment) =>
                payment.paidAt > latest ? payment.paidAt : latest,
              clearedPayments[0].paidAt
            )
          : null;

      return [
        {
          fileId: file.id,
          clientId: file.client.id,
          fileNumber: file.fileNumber,
          title: file.title,
          clientName: file.client.name,
          billed,
          paid,
          due,
          lastPaymentAt: lastPaymentAt?.toISOString() ?? null,
        },
      ];
    })
    .sort(
      (a, b) => b.due - a.due || a.clientName.localeCompare(b.clientName) || a.fileId - b.fileId
    );
  const totalDue = roundMoney(receivables.reduce((sum, row) => sum + row.due, 0));

  const [dailyReceipts, dailyLedger, dailyRefunds, legacyRefunds] = await Promise.all([
    prisma.payment.groupBy({
      by: ["paidAt"], where: { status: { in: ["CLEARED", "REFUNDED"] }, ...(chartWindow ? { paidAt: chartWindow } : {}) },
      _sum: { amount: true },
    }),
    showExpenses ? prisma.expense.groupBy({
      by: ["expenseDate"], where: chartWindow ? { expenseDate: chartWindow } : {}, _sum: { amount: true },
    }) : [],
    showExpenses ? prisma.paymentRefund.groupBy({
      by: ["refundedAt"], where: chartWindow ? { refundedAt: chartWindow } : {}, _sum: { amount: true },
    }) : [],
    showExpenses ? prisma.payment.groupBy({
      by: ["paidAt"],
      where: { status: "REFUNDED", refunds: { none: {} }, ...(chartWindow ? { paidAt: chartWindow } : {}) },
      _sum: { amount: true },
    }) : [],
  ]);
  const dailyCash = new Map<string, DailyCashPoint>();
  const recordCash = (at: Date, amount: number, kind: "received" | "expenses") => {
    if (!amount) return;
    const date = toDateString(at);
    const day = dailyCash.get(date) ?? { date, received: 0, expenses: 0 };
    day[kind] = roundMoney(day[kind] + amount);
    dailyCash.set(date, day);
  };
  for (const row of dailyReceipts) recordCash(row.paidAt, Number(row._sum.amount ?? 0), "received");
  for (const row of dailyLedger) recordCash(row.expenseDate, Number(row._sum.amount ?? 0), "expenses");
  for (const row of dailyRefunds) recordCash(row.refundedAt, Number(row._sum.amount ?? 0), "expenses");
  for (const row of legacyRefunds) recordCash(row.paidAt, Number(row._sum.amount ?? 0), "expenses");
  const cashPoints = [...dailyCash.values()].sort((a, b) => a.date.localeCompare(b.date));

  const selectedRangeLabel = formatDisplayRange(
    normalizedRange.from,
    normalizedRange.to
  );

  const outstandingCount = receivables.length;
  const selectedFileCount = periodFiles.length;

  return (
    <main className="min-h-screen bg-[#f4f4f1] text-[#171717]">
      <header className="border-b border-black/10 bg-white">
        <div className="mx-auto flex h-16 max-w-[1480px] items-center justify-between px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-black">
              <span className="text-[11px] font-extrabold tracking-tight text-[#f9a800]">
                A&I
              </span>
            </div>
            <div>
              <p className="text-sm font-semibold leading-none">A&I Global</p>
              <p className="mt-1 text-[10px] text-black/40">
                Client Workflow System
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right md:block">
              <p className="text-[10px] uppercase tracking-wider text-black/35">
                Signed in as
              </p>
              <p className="text-xs font-semibold">{user.username}</p>
            </div>
            <LogoutButton />
          </div>
        </div>
      </header>

      <Navigation currentPage="finance" />

      <section className="mx-auto max-w-[1480px] px-5 py-6 sm:px-8 sm:py-8">
        {/* Hero */}
        <div className="workspace-hero">
          <div>
            <div className="relative flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="workspace-hero-copy">
                <div className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#f9a800]" />
                  <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#f9a800]">
                    Finance dashboard
                  </p>
                </div>
                <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  Financial Overview
                </h1>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-white/55">
                  Review billing and cash movement for the selected period. Outstanding includes unpaid files from any date.
                </p>
              </div>

              <div className="workspace-hero-meta shrink-0 rounded-xl border border-white/10 text-left lg:text-right">
                <p className="text-[10px] uppercase tracking-[0.18em] text-white/35">
                  Selected period
                </p>
                <p className="mt-1 text-sm font-semibold text-white">
                  {selectedRangeLabel}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <form
          method="get"
          className="relative z-10 rounded-2xl border border-black/10 bg-white p-4 shadow-[0_14px_40px_rgba(0,0,0,0.06)] sm:p-5"
        >
          <input type="hidden" name="chartRange" value={chartRange} />
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_1.2fr_2fr_auto]">
            <FilterField label="From">
              <input
                name="from"
                type="date"
                defaultValue={normalizedRange.from}
                className="h-10 w-full rounded-xl border border-black/10 bg-[#fafaf8] px-3 text-sm outline-none transition focus:border-[#f9a800] focus:ring-2 focus:ring-[#f9a800]/15"
              />
            </FilterField>

            <FilterField label="To">
              <input
                name="to"
                type="date"
                defaultValue={normalizedRange.to}
                className="h-10 w-full rounded-xl border border-black/10 bg-[#fafaf8] px-3 text-sm outline-none transition focus:border-[#f9a800] focus:ring-2 focus:ring-[#f9a800]/15"
              />
            </FilterField>

            <FilterField label="Payment status">
              <ChoiceButtons pickerLabel="Payment status"
                name="status"
                defaultValue={status}
                className="h-10 w-full rounded-xl border border-black/10 bg-[#fafaf8] px-3 text-sm outline-none transition focus:border-[#f9a800] focus:ring-2 focus:ring-[#f9a800]/15"
              >
                <option value="ALL">All transactions</option>
                <option value="CLEARED">Cleared</option>
                <option value="REFUNDED">Refunded</option>
                <option value="CANCELLED">Cancelled</option>
              </ChoiceButtons>
            </FilterField>

            <FilterField label="Search">
              <input
                name="search"
                type="text"
                defaultValue={search}
                placeholder="Client, file number, service or reference..."
                className="h-10 w-full rounded-xl border border-black/10 bg-[#fafaf8] px-3 text-sm outline-none transition focus:border-[#f9a800] focus:ring-2 focus:ring-[#f9a800]/15"
              />
            </FilterField>

            <button
              type="submit"
              className="h-10 self-end rounded-xl bg-[#f9a800] px-5 text-xs font-bold text-black transition hover:bg-black hover:text-white"
            >
              Apply
            </button>
          </div>

          <FinanceQuickRange
            currentMonthStart={currentMonthStart}
            currentMonthEnd={currentMonthEnd}
            lastMonthStart={lastMonthStart}
            lastMonthEnd={lastMonthEnd}
            lastTwelveMonthsStart={lastTwelveMonthsStart}
            lastTwelveMonthsEnd={lastTwelveMonthsEnd}
          />
        </form>

        {/* KPI row */}
        <div className="compact-summary compact-summary-money compact-summary-leading compact-summary-finance mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <MetricCard
            eyebrow="Billed"
            title="Total billed"
            value={formatLkr(totalBilled)}
            subtitle={`${selectedFileCount} file${selectedFileCount === 1 ? "" : "s"} opened in range`}
            tone="neutral"
          />
          <MetricCard
            eyebrow="Received"
            title="Total received"
            value={formatLkr(totalIncome)}
            subtitle={`${periodClearedPayments.length} receipt${periodClearedPayments.length === 1 ? "" : "s"} recorded in this period`}
            tone="positive"
          />
          <MetricCard
            eyebrow="Outstanding"
            title="Total outstanding"
            value={formatLkr(totalDue)}
            subtitle={`${outstandingCount} unpaid file${outstandingCount === 1 ? "" : "s"} across all dates`}
            tone="warning"
          />
          {showExpenses && <>
          <MetricCard
            eyebrow="Expenses"
            title="Total expenses"
            value={formatLkr(totalExpenses)}
            subtitle="File expenses, business expenses and refunds"
            tone="expense"
          />
          <MetricCard
            eyebrow="Profit"
            title="Total profit"
            value={formatLkr(totalProfit)}
            subtitle="Total received minus total expenses"
            tone="accent"
          />
          </>}
        </div>

        {/* Main analysis */}
        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
          <section className="min-w-0 rounded-2xl border border-black/10 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#b77900]">
                  Cash movement
                </p>
                <h2 className="mt-1 text-lg font-semibold tracking-tight">
                  Daily cash movement
                </h2>
                <p className="mt-1 text-xs leading-5 text-black/40">
                  {showExpenses ? "Payments received and expenses (including refunds) on the same day." : "Payments received per day."}
                  {" "}Only days with activity are shown.
                </p>
              </div>
              <ChartRange value={chartRange} />
            </div>
            <DailyCashChart points={cashPoints} showExpenses={showExpenses} />
          </section>

          <section className="min-w-0 rounded-2xl border border-black/10 bg-black p-5 text-white shadow-sm sm:p-6">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#f9a800]">
              Financial snapshot
            </p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight">
              Collections and refunds
            </h2>

            <div className="mt-6 space-y-5">
              <SnapshotLine label="Received" value={totalIncome} strong />
              <SnapshotLine label="Refunded" value={totalRefunded} />
              <SnapshotLine label="Net received after refunds" value={netIncome} strong />
              {showExpenses && <>
              <SnapshotLine label="File and business expenses" value={ledgerExpenses} />
              <div className="border-t border-white/10 pt-5">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.16em] text-white/35">
                      Cash result
                    </p>
                    <p className="mt-1 text-2xl font-semibold tracking-tight text-[#f9a800]">
                      {formatLkr(totalProfit)}
                    </p>
                  </div>
                  <p className="max-w-[130px] text-right text-[10px] leading-4 text-white/35">
                    Income after refunds and business expenses.
                  </p>
                </div>
              </div>
              </>}
            </div>
          </section>
        </div>

        {/* Outstanding */}
        <section className="mt-6 overflow-hidden rounded-2xl border border-black/10 bg-white shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/10 px-5 py-5 sm:px-6">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#b77900]">
                Receivables
              </p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight">
                Outstanding balances
              </h2>
              <p className="mt-1 text-xs text-black/40">
                Current balances across all dates, including delivered files with money still due.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-[#fff8e8] px-3 py-2 text-right">
                <p className="text-[9px] uppercase tracking-wider text-[#a56e00]">
                  Outstanding
                </p>
                <p className="mt-0.5 text-sm font-bold text-[#8d6000]">
                  {formatLkr(totalDue)}
                </p>
              </div>
              <div className="rounded-xl bg-[#f6f6f4] px-3 py-2 text-right">
                <p className="text-[9px] uppercase tracking-wider text-black/35">
                  Files
                </p>
                <p className="mt-0.5 text-sm font-bold">{outstandingCount}</p>
              </div>
            </div>
          </div>

          {receivables.length === 0 ? (
            <EmptyState message="No outstanding balances." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px]">
                <thead>
                  <tr className="bg-[#fafaf8] text-left">
                    <th className="px-5 py-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-black/35">
                      Client
                    </th>
                    <th className="px-5 py-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-black/35">
                      File
                    </th>
                    <th className="px-5 py-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-black/35">
                      Billed
                    </th>
                    <th className="px-5 py-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-black/35">
                      Paid
                    </th>
                    <th className="px-5 py-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-black/35">
                      Outstanding
                    </th>
                    <th className="px-5 py-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-black/35">
                      Last payment
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {receivables.map((row) => (
                    <tr
                      key={row.fileId}
                      className="border-t border-black/5 transition hover:bg-[#fcfcfa]"
                    >
                      <td className="px-5 py-4">
                        {allowsRoute(actor, "/clients/:id", "GET") ? <Link
                          href={`/clients/${row.clientId}`}
                          className="text-xs font-semibold hover:text-[#b77900]"
                        >
                          {row.clientName}
                        </Link> : <span className="text-xs font-semibold">{row.clientName}</span>}
                      </td>
                      <td className="px-5 py-4">
                        {canViewFiles ? <Link
                          href={`/files/${row.fileId}`}
                          className="text-xs font-semibold hover:text-[#b77900]"
                        >
                          {row.fileNumber}
                        </Link> : <span className="text-xs font-semibold">{row.fileNumber}</span>}
                        <p className="mt-0.5 max-w-[260px] truncate text-[10px] text-black/35">
                          {row.title}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-xs font-medium">
                        {formatLkr(row.billed)}
                      </td>
                      <td className="px-5 py-4 text-xs text-black/55">
                        {formatLkr(row.paid)}
                      </td>
                      <td className="px-5 py-4">
                        <span className="rounded-full bg-[#fff4de] px-2.5 py-1 text-[10px] font-bold text-[#986600]">
                          {formatLkr(row.due)}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-black/45">
                        {row.lastPaymentAt ? formatDateTime(new Date(row.lastPaymentAt)) : "No payment yet"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Transactions */}
        <PaymentHistory
          canViewFiles={canViewFiles}
          initialPayments={historyPayments.map((payment) => ({
            id: payment.id,
            amount: Number(payment.amount),
            paymentMethod: payment.paymentMethod,
            status: payment.status,
            referenceNo: payment.referenceNo,
            paidAt: payment.paidAt.toISOString(),
            refundedAmount:
              payment.status === "REFUNDED" && payment.refunds.length === 0
                ? Number(payment.amount)
                : payment.refunds.reduce(
                    (sum, refund) => sum + Number(refund.amount),
                    0
                  ),
            displayStatus:
              payment.status === "CLEARED" &&
              payment.refunds.reduce((sum, refund) => sum + Number(refund.amount), 0) > 0
                ? "PARTIALLY_REFUNDED"
                : payment.status,
            refunds: payment.refunds.map((refund) => ({
              id: refund.id,
              amount: Number(refund.amount),
              reason: refund.reason,
              refundedAt: refund.refundedAt.toISOString(),
            })),
            clientFile: {
              id: payment.clientFile.id,
              fileNumber: payment.clientFile.fileNumber,
              title: payment.clientFile.title,
              client: {
                id: payment.clientFile.client.id,
                name: payment.clientFile.client.name,
              },
            },
          }))}
          initialTotal={transactionCount}
          pageSize={transactionPageSize}
          from={normalizedRange.from}
          to={normalizedRange.to}
          status={status}
          search={search}
        />
      </section>
    </main>
  );
}

function FilterField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-black/35">
        {label}
      </label>
      {children}
    </div>
  );
}

function MetricCard({
  eyebrow,
  title,
  value,
  subtitle,
  tone,
}: {
  eyebrow: string;
  title: string;
  value: string;
  subtitle: string;
  tone: "neutral" | "positive" | "warning" | "expense" | "accent";
}) {
  const accentClass = {
    neutral: "bg-[#f9a800] text-black",
    positive: "bg-[#edf7e7] text-[#456a29]",
    warning: "bg-[#fff5df] text-[#996600]",
    expense: "bg-[#f6f0eb] text-[#755945]",
    accent: "bg-black text-[#f9a800]",
  }[tone];

  return (
    <div className="group rounded-2xl border border-black/10 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.17em] text-black/30">
            {eyebrow}
          </p>
          <p className="mt-1 text-xs font-semibold text-black/70">{title}</p>
        </div>
        <span className={`h-8 min-w-8 rounded-lg px-2 py-2 text-center text-[9px] font-bold ${accentClass}`}>
          {tone === "positive" ? "IN" : tone === "warning" ? "DUE" : tone === "expense" ? "OUT" : tone === "accent" ? "NET" : "LKR"}
        </span>
      </div>
      <p className="mt-5 break-words text-[22px] font-semibold tracking-tight sm:text-2xl">
        {value}
      </p>
      <p className="mt-1.5 text-[10px] leading-4 text-black/35">{subtitle}</p>
    </div>
  );
}

function SnapshotLine({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: number;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-xs text-white/45">{label}</span>
      <span className={`text-sm ${strong ? "font-semibold text-white" : "font-medium text-white/75"}`}>
        {formatLkr(value)}
      </span>
    </div>
  );
}

function DailyCashChart({ points, showExpenses }: { points: DailyCashPoint[]; showExpenses: boolean }) {
  if (!points.length) return <EmptyState message="No cash movement in this chart period." />;
  const max = points.reduce((peak, point) => Math.max(peak, point.received, point.expenses), 0.01);
  const dateLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" });

  return (
    <>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-black/65">
        <span className="flex items-center gap-2"><span aria-hidden className="h-3 w-3 rounded-sm bg-emerald-700" />Received payments</span>
        {showExpenses && <span className="flex items-center gap-2"><span aria-hidden className="h-3 w-3 rounded-sm bg-rose-600" />Expenses incl. refunds</span>}
      </div>
      <div tabIndex={0} role="region" aria-label="Scrollable daily cash movement chart" className="mt-3 overflow-x-auto rounded-xl border border-black/10 bg-[#fbfbf8] p-3 focus-visible:outline-2 focus-visible:outline-emerald-700">
        <div className="flex min-w-max items-start gap-2">
          {points.map((point) => (
            <div key={point.date} className="w-24 shrink-0 text-center">
              <div aria-hidden className="flex h-44 items-end justify-center gap-1.5 border-b border-black/20 px-1">
                <div className="w-5 rounded-t bg-emerald-700" style={{ height: (point.received / max * 100) + "%" }} />
                {showExpenses && <div className="w-5 rounded-t bg-rose-600" style={{ height: (point.expenses / max * 100) + "%" }} />}
              </div>
              <p className="pt-2 text-[11px] font-semibold text-black/75"><time dateTime={point.date}>{dateLabel.format(new Date(point.date))}</time></p>
              <p className="text-[10px] tabular-nums text-emerald-800"><span className="sr-only">Received: </span>{formatLkr(point.received)}</p>
              {showExpenses && <p className="text-[10px] tabular-nums text-rose-700"><span className="sr-only">Expenses including refunds: </span>{formatLkr(point.expenses)}</p>}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex min-h-32 items-center justify-center rounded-2xl border border-dashed border-black/10 bg-[#fafaf8] px-5 text-center">
      <p className="text-xs text-black/35">{message}</p>
    </div>
  );
}

/* --------------------------------------------------
   Data helpers
-------------------------------------------------- */

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function isDateString(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function normalizeDateRange(from: string, to: string) {
  return from <= to
    ? { from, to }
    : { from: to, to: from };
}

function sriLankaStartOfDay(dateString: string) {
  return new Date(`${dateString}T00:00:00+05:30`);
}

function addDays(dateString: string, days: number) {
  const date = sriLankaStartOfDay(dateString);
  date.setUTCDate(date.getUTCDate() + days);
  return toDateString(date);
}

function toDateString(date: Date) {
  const parts = getColomboDateParts(date);
  return parts.date;
}

function getColomboDateParts(date: Date) {
  const formatted = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    formatted
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value])
  );

  return {
    year: values.year,
    month: values.month,
    date: `${values.year}-${values.month}-${values.day}`,
  };
}

function getLastDayOfMonth(year: number, month: number) {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${pad2(month)}-${pad2(lastDay)}`;
}

function getPreviousMonth(year: number, month: number) {
  if (month === 1) {
    return { year: year - 1, month: 12 };
  }

  return { year, month: month - 1 };
}

function getMonthStartYearsAgo(yearsAgo: number) {
  const now = getColomboDateParts(new Date());
  const year = Number(now.year) - yearsAgo;
  const month = Number(now.month);
  return `${year}-${pad2(month)}-01`;
}

function formatDisplayRange(from: string, to: string) {
  const start = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);

  const formatter = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

  return `${formatter.format(start)} - ${formatter.format(end)}`;
}

function formatDateTime(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Colombo",
  }).format(date);
}

function formatLkr(value: number) {
  return `LKR ${new Intl.NumberFormat("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)}`;
}

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

type PaymentForNetPaid = {
  amount: unknown;
  status: string;
  refunds?: Array<{ amount: unknown }>;
};

function netPaidAmount(payment: PaymentForNetPaid): number {
  const amount = Number(payment.amount ?? 0);
  const refunded = (payment.refunds ?? []).reduce(
    (sum, refund) => sum + Number(refund.amount ?? 0),
    0
  );

  if (payment.status === "CLEARED") {
    return Math.max(amount - refunded, 0);
  }

  if (payment.status === "REFUNDED") {
    // Compatibility for older records that used only the status to store a full refund.
    return (payment.refunds ?? []).length === 0
      ? 0
      : Math.max(amount - refunded, 0);
  }

  return 0;
}

function pad2(value: number) {
  return value.toString().padStart(2, "0");
}

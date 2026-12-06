import ChoiceButtons from "@/app/components/ChoiceButtons";
import { authorizeBusinessPage } from "@/lib/business-access";
import { restrictedAuditModules } from "@/lib/audit-visibility";
import { readSessionCookie } from "@/lib/request-session";
import { redirect } from "next/navigation";
import Navigation from "../components/Navigation";
import LogoutButton from "../dashboard/LogoutButton";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import type { ReactNode } from "react";
import AuditLogsClient from "./AuditLogsClient";

type SearchParams = Record<string, string | string[] | undefined>;

const MODULES = [
  "AUTH",
  "CLIENTS",
  "FILES",
  "FOLLOW_UPS",
  "WORKFLOWS",
  "SUBTASKS",
  "STAFF",
  "THIRD_PARTIES",
  "CALENDAR",
  "PAYMENTS",
  "FINANCE",
  "SETTINGS",
] as const;

const ACTIONS = [
  "LOGIN",
  "LOGOUT",
  "PASSWORD_CHANGE",
  "CREATE",
  "UPDATE",
  "CANCEL",
  "ASSIGN",
  "COMPLETE",
  "ACTIVATE",
  "DEACTIVATE",
  "DELETE",
  "REVERSE",
  "REFUND",
  "STATUS_CHANGE",
  "RESCHEDULE",
  "NOTE",
  "CONTACT",
  "CONVERT",
  "EXPENSE_CREATE",
  "EXPENSE_UPDATE",
  "EXPENSE_DELETE",
  "DATABASE_BACKUP",
] as const;

export default async function AuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const actor = await authorizeBusinessPage("/audit-logs");
  const sessionUser = (await readSessionCookie());

  if (!sessionUser?.value) {
    redirect("/login");
  }

  const userId = Number(sessionUser.value);

  if (!Number.isInteger(userId) || userId <= 0) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      username: true,
    },
  });

  if (!user) {
    redirect("/login");
  }

  const params = await searchParams;

  const getParam = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] ?? "" : value ?? "";

  const today = getColomboDate(new Date());
  const thirtyDaysAgo = addDays(today, -29);

  const fromParam = getParam(params.from);
  const toParam = getParam(params.to);

  const from = isDateString(fromParam) ? fromParam : thirtyDaysAgo;
  const to = isDateString(toParam) ? toParam : today;

  const moduleFilter = getParam(params.module);
  const action = getParam(params.action);
  const search = getParam(params.search).trim();

  const rawPage = Number.parseInt(getParam(params.page), 10);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const pageSize = 20;

  const normalizedFrom = from <= to ? from : to;
  const normalizedTo = from <= to ? to : from;

  const rangeStart = new Date(
    `${normalizedFrom}T00:00:00+05:30`
  );

  const rangeEnd = new Date(
    `${normalizedTo}T00:00:00+05:30`
  );

  rangeEnd.setUTCDate(rangeEnd.getUTCDate() + 1);

  const where: Prisma.AuditLogWhereInput = {
    NOT: { module: { in: restrictedAuditModules(actor) } },
    createdAt: {
      gte: rangeStart,
      lt: rangeEnd,
    },

    ...(moduleFilter
      ? {
          module: moduleFilter,
        }
      : {}),

    ...(action
      ? {
          action,
        }
      : {}),

    ...(search
      ? {
          OR: [
            {
              description: {
                contains: search,
              },
            },
            {
              entity: {
                contains: search,
              },
            },
            {
              user: {
                username: {
                  contains: search,
                },
              },
            },
          ],
        }
      : {}),
  };

  const total = await prisma.auditLog.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, totalPages);

  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: [
      { createdAt: "desc" },
      { id: "desc" },
    ],
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
    select: {
      id: true,
      createdAt: true,
      module: true,
      action: true,
      entity: true,
      entityId: true,
      description: true,
      metadata: true,
      user: {
        select: {
          username: true,
        },
      },
    },
  });

  const startItem = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, total);

  return (
    <main className="min-h-screen bg-[#f6f6f4] text-[#171717]">
      {/* Header */}
      <header className="border-b border-black/10 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-black">
              <span className="text-xs font-bold text-[#f9a800]">
                A&I
              </span>
            </div>

            <div>
              <p className="text-sm font-semibold">
                A&I Global
              </p>
              <p className="text-[10px] text-black/40">
                Client Workflow System
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-xs text-black/40">
                Logged in as
              </p>
              <p className="text-sm font-medium">
                {user.username}
              </p>
            </div>

            <LogoutButton />
          </div>
        </div>
      </header>

      {/* Navigation */}
      <Navigation currentPage="audit-logs" />

      {/* Main Content */}
      <section className="mx-auto max-w-7xl px-6 py-8">
        <div className="workspace-hero workspace-hero-copy">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#f9a800]">
            Audit Logs
          </p>

          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            Audit Logs
          </h1>

          <p className="mt-2 max-w-3xl text-sm leading-6 text-black/50">
            Review meaningful system actions with user, module,
            action, time and details.
          </p>
        </div>

        {/* Filters */}
        <form
          method="get"
          className="mt-8 rounded-xl border border-black/10 bg-white p-5 shadow-sm"
        >
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            <FilterField label="From">
              <input
                name="from"
                type="date"
                defaultValue={normalizedFrom}
                className={inputClass}
              />
            </FilterField>

            <FilterField label="To">
              <input
                name="to"
                type="date"
                defaultValue={normalizedTo}
                className={inputClass}
              />
            </FilterField>

            <FilterField label="Module">
              <ChoiceButtons pickerLabel="Module"
                name="module"
                defaultValue={moduleFilter}
                className={inputClass}
              >
                <option value="">All Modules</option>

                {MODULES.map((item) => (
                  <option key={item} value={item}>
                    {formatLabel(item)}
                  </option>
                ))}
              </ChoiceButtons>
            </FilterField>

            <FilterField label="Action">
              <ChoiceButtons pickerLabel="Action"
                name="action"
                defaultValue={action}
                className={inputClass}
              >
                <option value="">All Actions</option>

                {ACTIONS.map((item) => (
                  <option key={item} value={item}>
                    {formatLabel(item)}
                  </option>
                ))}
              </ChoiceButtons>
            </FilterField>

            <FilterField label="Search">
              <input
                name="search"
                defaultValue={search}
                placeholder="User, details or entity..."
                className={inputClass}
              />
            </FilterField>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-[10px] text-black/35">
              Showing {startItem}-{endItem} of {total} matching log
              {total === 1 ? "" : "s"}
            </p>

            <button
              type="submit"
              className="h-10 rounded-lg bg-black px-5 text-xs font-semibold text-white transition hover:bg-[#f9a800] hover:text-black"
            >
              Apply Filters
            </button>
          </div>
        </form>

        {/* Activity History */}
        <AuditLogsClient
          initialLogs={logs.map((log) => ({
            id: log.id,
            createdAt: log.createdAt.toISOString(),
            module: log.module,
            action: log.action,
            entity: log.entity,
            entityId: log.entityId,
            description: log.description,
            user: log.user,
          }))}
          initialTotal={total}
          initialPage={currentPage}
          pageSize={pageSize}
          filters={{
            from: normalizedFrom,
            to: normalizedTo,
            module: moduleFilter,
            action,
            search,
          }}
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
      <label className="mb-1.5 block text-xs font-medium text-black/50">
        {label}
      </label>

      {children}
    </div>
  );
}

const inputClass =
  "h-10 w-full rounded-lg border border-black/10 bg-white px-3 text-sm outline-none focus:border-[#f9a800] focus:ring-2 focus:ring-[#f9a800]/10";

function isDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function addDays(dateString: string, days: number): string {
  const date = new Date(`${dateString}T00:00:00Z`);

  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

function getColomboDate(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function formatLabel(value: string): string {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}


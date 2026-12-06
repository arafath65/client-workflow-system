import { authorizeBusinessPage } from "@/lib/business-access";
import { permits } from "@/lib/access-policy";
import { readSessionCookie } from "@/lib/request-session";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

import Navigation from "../components/Navigation";
import LogoutButton from "../dashboard/LogoutButton";
import AddStaffButton from "./AddStaffButton";
import EditStaffButton from "./EditStaffButton";
import StaffStatusButton from "./StaffStatusButton";
import StaffFilter from "./StaffFilter";

export default async function StaffPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
  }>;
}) {
  const actor = await authorizeBusinessPage("/staff");
  const canManage = permits(actor, "staff.manage");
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
      id: true,
      username: true,
    },
  });

  if (!user) {
    redirect("/login");
  }

  const params = await searchParams;
  const filter = params.status || "active";

  const staff = await prisma.staff.findMany({
    where:
      filter === "inactive"
        ? { status: false }
        : filter === "all"
          ? undefined
          : { status: true },
    orderBy: {
      name: "asc",
    },
  });

  const [totalStaff, activeCount, inactiveCount] =
    await Promise.all([
      prisma.staff.count(),
      prisma.staff.count({
        where: {
          status: true,
        },
      }),
      prisma.staff.count({
        where: {
          status: false,
        },
      }),
    ]);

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
      <Navigation currentPage="staff" />

      {/* Main Content */}
      <section className="mx-auto max-w-7xl px-6 py-8">
        {/* Page Heading */}
        <div className="workspace-hero flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="workspace-hero-copy">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#f9a800]">
              Administration
            </p>

            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              Staff
            </h1>

            <p className="mt-2 text-sm text-black/50">
              Manage staff members who can be assigned to workflow
              tasks.
            </p>
          </div>

          {canManage && <AddStaffButton />}
        </div>

        {/* Summary Cards */}
        <div className="compact-summary mt-8 grid gap-4 sm:grid-cols-3">
          <SummaryCard
            title="Total Staff"
            value={totalStaff.toString()}
          />

          <SummaryCard
            title="Active"
            value={activeCount.toString()}
          />

          <SummaryCard
            title="Inactive"
            value={inactiveCount.toString()}
          />
        </div>

        {/* Staff Members */}
        <div className="mt-8 overflow-hidden rounded-xl border border-black/10 bg-white">
          {/* Staff Members Header + Filter */}
          <div className="flex items-center justify-between gap-4 border-b border-black/10 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold">
                Staff Members
              </h2>

              <p className="mt-1 text-xs text-black/40">
                Staff available for assignment to workflow steps.
              </p>
            </div>

            <StaffFilter />
          </div>

          {/* Staff Table */}
          {staff.length === 0 ? (
            <div className="flex min-h-64 items-center justify-center">
              <div className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-black/[0.04]">
                  <span className="text-lg text-black/30">
                    +
                  </span>
                </div>

                <p className="mt-4 text-sm font-medium text-black/50">
                  {filter === "inactive"
                    ? "No inactive staff members"
                    : filter === "all"
                      ? "No staff members yet"
                      : "No active staff members"}
                </p>

                <p className="mt-1 text-xs text-black/30">
                  {filter === "active"
                    ? "Add your first staff member to get started."
                    : "Try changing the staff filter."}
                </p>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px]">
                <thead>
                  <tr className="border-b border-black/10 bg-[#fafaf9]">
                    <th className="px-5 py-3 text-left text-[10px] font-semibold uppercase tracking-wider text-black/40">
                      Name
                    </th>

                    <th className="px-5 py-3 text-left text-[10px] font-semibold uppercase tracking-wider text-black/40">
                      Position
                    </th>

                    <th className="px-5 py-3 text-left text-[10px] font-semibold uppercase tracking-wider text-black/40">
                      Phone
                    </th>

                    <th className="px-5 py-3 text-left text-[10px] font-semibold uppercase tracking-wider text-black/40">
                      Email
                    </th>

                    <th className="px-5 py-3 text-left text-[10px] font-semibold uppercase tracking-wider text-black/40">
                      Status
                    </th>

                    <th className="px-5 py-3 text-right text-[10px] font-semibold uppercase tracking-wider text-black/40">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {staff.map((member) => (
                    <tr
                      key={member.id}
                      className={`border-b border-black/5 transition last:border-b-0 hover:bg-[#fafaf9] ${
                        !member.status ? "opacity-60" : ""
                      }`}
                    >
                      {/* Name */}
                      <td className="px-5 py-4">
                        <p className="text-xs font-semibold">
                          {member.name}
                        </p>
                      </td>

                      {/* Position */}
                      <td className="px-5 py-4 text-xs text-black/55">
                        {member.position || "—"}
                      </td>

                      {/* Phone */}
                      <td className="px-5 py-4 text-xs text-black/55">
                        {member.phone || "—"}
                      </td>

                      {/* Email */}
                      <td className="px-5 py-4 text-xs text-black/55">
                        {member.email || "—"}
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4">
                        <StatusBadge active={member.status} />
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-4">
                          {canManage && <EditStaffButton staff={member} />}

                          {canManage && <StaffStatusButton
                            id={member.id}
                            active={member.status}
                          />}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

/* --------------------------------
   Summary Card
--------------------------------- */

function SummaryCard({
  title,
  value,
}: {
  title: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-black/10 bg-white p-5 shadow-sm">
      <p className="text-xs font-medium text-black/45">
        {title}
      </p>

      <p className="mt-3 text-2xl font-semibold">
        {value}
      </p>
    </div>
  );
}

/* --------------------------------
   Status Badge
--------------------------------- */

function StatusBadge({
  active,
}: {
  active: boolean;
}) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-medium ${
        active
          ? "bg-[#f9a800]/10 text-[#a66f00]"
          : "bg-black/[0.05] text-black/40"
      }`}
    >
      {active ? "Active" : "Inactive"}
    </span>
  );
}
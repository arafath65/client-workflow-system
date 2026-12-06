import { allowsRoute } from "@/lib/access-routes";
import FileLifecyclePanel from "@/app/components/FileLifecyclePanel";
import DeliveryPanel from "@/app/components/DeliveryPanel";
import { authorizeBusinessPage } from "@/lib/business-access";
import { canUpdateWorkflowTask, permits, type AccessActor } from "@/lib/access-policy";
import { readSessionCookie } from "@/lib/request-session";
import Link from "next/link";
import FileFinance from "./FileFinance";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getFileStatusBadge } from "@/lib/client-file-filters";
import Navigation from "../../components/Navigation";
import WorkflowTaskCheckbox from "./WorkflowTaskCheckbox";
import StepStaffAssignment from "./StepStaffAssignment";
import WorkflowSubTaskStaffAssignment from "./WorkflowSubTaskStaffAssignment";

type FileDetailsPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function FileDetailsPage({
  params,
}: FileDetailsPageProps) {
  const accessActor = await authorizeBusinessPage("/files/:id");
  const showFinance = permits(accessActor, "finance.payments.view");
  const showFileExpenses = permits(accessActor, "finance.expenses.view");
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
  // File ID
  // --------------------------------------------------

  const { id } = await params;
  const fileId = Number(id);

  if (!Number.isInteger(fileId) || fileId <= 0) {
    notFound();
  }

  // --------------------------------------------------
  // Client File
  // --------------------------------------------------

  const clientFile =
    await prisma.clientFile.findUnique({
      where: {
        id: fileId,
      },

      include: {
        client: {
          select: {
            id: true,
            name: true,
            whatsapp: true,
          },
        },

        thirdParty: {
          select: {
            id: true,
            name: true,
            whatsapp: true,
          },
        },

        fileWorkflows: {
          orderBy: {
            createdAt: "asc",
          },

          include: {
            // --------------------------------------------------
            // Main Responsible Staff
            // --------------------------------------------------

            assignedStaff: {
              select: {
                id: true,
                name: true,
              },
            },

            workflowTemplate: {
              select: {
                id: true,
                name: true,
                description: true,
                trackingMode: true,
                defaultStaffId: true,
                defaultStaff: {
                  select: { id: true, name: true },
                },
              },
            },

            documents: {
              orderBy: {
                sortOrder: "asc",
              },
              include: {
                documentType: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },

            tasks: {
              orderBy: {
                workflowStep: {
                  stepNumber: "asc",
                },
              },

              include: {
                fileWorkflowDocument: {
                  select: {
                    id: true,
                    documentName: true,
                  },
                },

                workflowStep: {
                  select: {
                    id: true,
                    stepNumber: true,
                    title: true,
                    description: true,
                    defaultStaffId: true,
                    defaultStaff: {
                      select: { id: true, name: true },
                    },
                  },
                },

                // --------------------------------------------------
                // File-Specific Step Staff Override
                // --------------------------------------------------

                assignedStaff: {
                  select: {
                    id: true,
                    name: true,
                  },
                },

                // --------------------------------------------------
                // File Subtasks
                // --------------------------------------------------

                subTasks: {
                  orderBy: {
                    workflowSubTask: {
                      subTaskNumber: "asc",
                    },
                  },

                  include: {
                    workflowSubTask: {
  select: {
    id: true,
    subTaskNumber: true,
    title: true,
    description: true,
    defaultStaffId: true,
    defaultStaff: {
      select: {
        id: true,
        name: true,
      },
    },
  },
},

                    assignedStaff: {
                      select: {
                        id: true,
                        name: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

  if (!clientFile) {
    notFound();
  }

  // --------------------------------------------------
  // Primary Workflow
  // --------------------------------------------------

  const fileWorkflow =
    clientFile.fileWorkflows[0] || null;

  const workflowTasks =
    fileWorkflow?.tasks || [];

  // --------------------------------------------------
  // Main Responsible Staff
  // --------------------------------------------------

  const mainResponsibleStaff =
    fileWorkflow?.assignedStaff?.name ||
    fileWorkflow?.workflowTemplate.defaultStaff?.name ||
    "";

  const fileStatusLabel = getFileStatusBadge(clientFile).label;
  const canManageDelivery = permits(accessActor, "files.delivery.manage");
  const deliveryStaffNames = canManageDelivery && clientFile.status === "COMPLETED" && clientFile.deliveryReadyAt && !clientFile.deliveredOn
    ? [...new Set((await prisma.staff.findMany({ where: { status: true }, select: { name: true }, orderBy: { name: "asc" } })).map(({ name }) => name.trim()).filter(Boolean))]
    : [];

  const [expenseRows, expenseTotals] = showFileExpenses ? await Promise.all([
    prisma.expense.findMany({ where: { clientFileId: clientFile.id }, orderBy: [{ expenseDate: "desc" }, { id: "desc" }],
      select: { id: true, expenseDate: true, category: true, description: true, amount: true, paymentMethod: true, referenceNo: true } }),
    prisma.expense.aggregate({ where: { clientFileId: clientFile.id }, _sum: { amount: true } }),
  ]) : [[], null];

  return (
    <main className="min-h-screen bg-[#f6f6f4] text-[#171717]">
      {/* Header */}
      <header className="border-b border-black/10 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          {/* Brand */}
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

          {/* User */}
          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-xs text-black/40">
                Logged in as
              </p>

              <p className="text-sm font-medium">
                {user.username}
              </p>
            </div>

            <form
              action="/api/auth/logout"
              method="POST"
            >
              <button
                type="submit"
                className="rounded-lg border border-black/10 px-3 py-2 text-xs font-medium hover:bg-black/[0.03]"
              >
                Logout
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Navigation */}
      <Navigation currentPage="files" />

      {/* Main Content */}
      <section className="mx-auto max-w-7xl px-6 py-8">
        <FileLifecyclePanel fileId={clientFile.id} status={clientFile.status} closed={!!clientFile.closedAt}
        delivered={!!clientFile.deliveredOn} canManage={permits(accessActor, "files.lifecycle.manage")} />
      <div className="mb-4 rounded-xl bg-white"><DeliveryPanel fileId={clientFile.id} status={clientFile.status} ready={!!clientFile.deliveryReadyAt}
            deliveredOn={clientFile.deliveredOn?.toISOString().slice(0, 10) ?? null} method={clientFile.deliveryMethod}
            handedBy={clientFile.deliveryHandedBy} reference={clientFile.deliveryReference} recordedBy={clientFile.deliveryRecordedBy}
            canManage={canManageDelivery} staffNames={deliveryStaffNames} /></div>
        {/* Breadcrumb */}
        <div className="mb-6 flex items-center gap-2">
          {allowsRoute(accessActor, "/clients/:id", "GET") ? <Link
            href={`/clients/${clientFile.client.id}`}
            className="text-xs font-medium text-black/40 hover:text-black"
          >
            ← Back to Client
          </Link> : <Link href="/files" className="text-xs font-medium text-black/40 hover:text-black">Back to Files</Link>}

          <span className="text-xs text-black/20">
            /
          </span>

          <span className="text-xs text-black/40">
            {clientFile.fileNumber}
          </span>
        </div>

        {/* File Header */}
        <div className="rounded-xl border border-black/10 bg-white p-6">
          <div className="workspace-hero workspace-hero-inset flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            {/* Main Info */}
            <div className="workspace-hero-copy">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#f9a800]">
                Client File
              </p>

              <h1 className="mt-2 text-3xl font-semibold tracking-tight">
                {clientFile.fileNumber}
              </h1>

              <p className="mt-2 text-sm text-black/45">
                {fileWorkflow?.workflowTemplate.name ||
                  clientFile.title}
              </p>
            </div>

            {/* Status */}
            <FileStatusBadge label={fileStatusLabel} />
          </div>

          {/* Information */}
          <div className="mt-6 grid gap-5 border-t border-black/10 pt-6 sm:grid-cols-2 lg:grid-cols-4">
            <InfoItem
              label="Client"
              value={clientFile.client.name}
            />

            <InfoItem
              label="WhatsApp"
              value={
                clientFile.client.whatsapp ||
                "Not provided"
              }
            />

            <InfoItem
              label="Service Type"
              value={
                fileWorkflow?.workflowTemplate.name ||
                clientFile.title
              }
            />

            <InfoItem
              label="Third Party"
              value={
                clientFile.thirdParty?.name ||
                "Direct"
              }
            />

            <InfoItem
              label="File Number"
              value={clientFile.fileNumber}
            />

            <InfoItem
              label="Opened"
              value={formatDate(
                clientFile.openedAt
              )}
            />

            <InfoItem
              label="File Status"
              value={fileStatusLabel}
            />

            <InfoItem
              label="Workflow Status"
              value={
                fileWorkflow
                  ? formatStatus(
                      fileWorkflow.status
                    )
                  : "Not Started"
              }
            />
          </div>

          {/* Description */}
          {clientFile.description && (
            <div className="mt-6 border-t border-black/10 pt-6">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-black/40">
                Description
              </p>

              <p className="mt-2 text-sm leading-6 text-black/65">
                {clientFile.description}
              </p>
            </div>
          )}
        </div>

       

        {/* Workflow */}
        <div className="mt-6 rounded-xl border border-black/10 bg-white p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#f9a800]">
              Workflow
            </p>

            <h2 className="mt-1 text-lg font-semibold">
              {fileWorkflow?.workflowTemplate.name ||
                "No Workflow"}
            </h2>

            {/* Main Responsible Staff */}
            <div className="mt-3 flex items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-black/30">
                Main Responsible
              </span>

              <span className="text-xs font-semibold text-black/65">
                {fileWorkflow?.assignedStaff?.name ||
                  "Unassigned"}
              </span>
            </div>

            {fileWorkflow?.workflowTemplate
              .description && (
              <p className="mt-1 text-xs text-black/40">
                {
                  fileWorkflow.workflowTemplate
                    .description
                }
              </p>
            )}
          </div>

          {fileWorkflow && fileWorkflow.documents.length > 0 ? (
              <div className="mt-6 space-y-5">
                {fileWorkflow.documents.map((document, index) => {
                  const documentTasks = workflowTasks.filter(
                    (task) =>
                      task.fileWorkflowDocumentId === document.id
                  );

                  const completedTaskCount = documentTasks.filter(
                    (task) => task.status === "COMPLETED"
                  ).length;

                  const progress =
                    documentTasks.length > 0
                      ? Math.round(
                          (completedTaskCount /
                            documentTasks.length) *
                            100
                        )
                      : 0;

                  return (
                    <div
                      key={document.id}
                      className="overflow-hidden rounded-xl border border-black/10 bg-[#fcfcfa]"
                    >
                      {/* Document Header */}
                      <div className="border-b border-black/10 bg-white px-5 py-4">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <div className="flex items-center gap-3">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f9a800] text-[10px] font-bold text-black">
                                {index + 1}
                              </span>

                              <div className="min-w-0">
                                <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-black/30">
                                  Document {index + 1}
                                </p>

                                <h3 className="mt-0.5 truncate text-base font-semibold">
                                  {document.documentName}
                                </h3>

                                <p className="mt-0.5 text-[10px] text-black/35">
                                  {document.documentType.name}
                                </p>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                            {showFinance && <span className="rounded-full bg-black/[0.04] px-2.5 py-1 text-[9px] font-medium text-black/50">
                              LKR {formatMoney(document.finalAmount)}
                            </span>}

                            <DocumentStatusBadge
                              status={document.status}
                            />
                          </div>
                        </div>

                        {/* Document Progress */}
                        <div className="mt-4 rounded-lg bg-[#fafaf9] p-3">
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-black/30">
                              Progress
                            </p>

                            <p className="text-[10px] font-medium text-black/45">
                              {completedTaskCount} of {documentTasks.length} steps completed
                            </p>
                          </div>

                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/[0.06]">
                            <div
                              className="h-full rounded-full bg-[#f9a800] transition-all"
                              style={{
                                width: `${progress}%`,
                              }}
                            />
                          </div>

                          <p className="mt-1.5 text-right text-[10px] font-semibold text-black/45">
                            {progress}%
                          </p>
                        </div>
                      </div>

                      {/* Document Workflow Steps */}
                      <div className="p-4 sm:p-5">
                        {documentTasks.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-black/10 bg-white p-5 text-center">
                            <p className="text-xs text-black/40">
                              No workflow steps found for this document.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {documentTasks.map((task) => {
                              const effectiveStepStaff =
                                task.assignedStaff?.name ||
                                task.workflowStep.defaultStaff?.name ||
                                mainResponsibleStaff ||
                                "Unassigned";

                              return (
                                <WorkflowTaskRow
                                  key={task.id}
                                  taskId={task.id}
                    accessActor={accessActor}
                    effectiveStaffId={task.assignedStaffId ?? task.workflowStep.defaultStaffId ?? fileWorkflow?.assignedStaffId}
                                  stepNumber={
                                    task.workflowStep.stepNumber
                                  }
                                  title={task.workflowStep.title}
                                  description={
                                    task.workflowStep.description
                                  }
                                  status={task.status}
                                  assignedStaffId={
                                    task.assignedStaff?.id || null
                                  }
                                  inheritedStaffName={
                                    task.workflowStep.defaultStaff?.name ||
                                    mainResponsibleStaff ||
                                    "Unassigned"
                                  }
                                  subTasks={task.subTasks}
                                  effectiveStepStaff={
                                    effectiveStepStaff
                                  }
                                />
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
          ) : workflowTasks.length === 0 ? (
            <div className="mt-6 flex min-h-32 items-center justify-center rounded-lg border border-dashed border-black/10 bg-[#fafaf9]">
              <p className="text-sm text-black/40">
                No workflow tasks found.
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-3">
              {workflowTasks.map((task) => {
                const effectiveStepStaff =
                  task.assignedStaff?.name ||
                  task.workflowStep.defaultStaff?.name ||
                  mainResponsibleStaff ||
                  "Unassigned";

                return (
                  <WorkflowTaskRow
                    key={task.id}
                    taskId={task.id}
                    accessActor={accessActor}
                    effectiveStaffId={task.assignedStaffId ?? task.workflowStep.defaultStaffId ?? fileWorkflow?.assignedStaffId}
                    stepNumber={task.workflowStep.stepNumber}
                    title={task.workflowStep.title}
                    description={task.workflowStep.description}
                    status={task.status}
                    assignedStaffId={
                      task.assignedStaff?.id || null
                    }
                    inheritedStaffName={
                      task.workflowStep.defaultStaff?.name ||
                      mainResponsibleStaff ||
                      "Unassigned"
                    }
                    subTasks={task.subTasks}
                    effectiveStepStaff={effectiveStepStaff}
                  />
                );
              })}
            </div>
          )}        </div>

         {/* Service Pricing */}
{showFinance && <><div className="mt-6 rounded-xl border border-black/10 bg-white p-5">
  <div>
    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#f9a800]">
      Billing
    </p>

    <h2 className="mt-1 text-lg font-semibold">
      Service Pricing
    </h2>

    <p className="mt-1 text-xs text-black/40">
      Agreed pricing for services in this client file.
    </p>
  </div>

  {clientFile.fileWorkflows.length === 0 ? (
    <div className="mt-5 rounded-lg border border-dashed border-black/10 bg-[#fafaf9] p-6 text-center">
      <p className="text-sm text-black/40">
        No services added to this file.
      </p>
    </div>
  ) : (
    <>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[820px]">
          <thead>
            <tr className="border-b border-black/10 bg-[#fafaf9]">
              <th className="px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-wider text-black/40">
                Service
              </th>

              <th className="px-4 py-3 text-right text-[10px] font-semibold uppercase tracking-wider text-black/40">
                Unit Price
              </th>

              <th className="px-4 py-3 text-right text-[10px] font-semibold uppercase tracking-wider text-black/40">
                Qty
              </th>

              <th className="px-4 py-3 text-right text-[10px] font-semibold uppercase tracking-wider text-black/40">
                Total Amount
              </th>

              <th className="px-4 py-3 text-right text-[10px] font-semibold uppercase tracking-wider text-black/40">
                Discount
              </th>

              <th className="px-4 py-3 text-right text-[10px] font-semibold uppercase tracking-wider text-black/40">
                Final Amount
              </th>
            </tr>
          </thead>

          <tbody>
            {clientFile.fileWorkflows.map((workflow) => (
              <tr
                key={workflow.id}
                className="border-b border-black/5 last:border-b-0"
              >
                <td className="px-4 py-4">
                  <p className="text-sm font-medium text-black">
                    {workflow.workflowTemplate.name}
                  </p>
                </td>

                <td className="px-4 py-4 text-right text-sm text-black/70">
                  {formatMoney(
                    Number(workflow.quantity) > 0
                      ? Number(workflow.baseAmount) /
                          Number(workflow.quantity)
                      : Number(workflow.baseAmount)
                  )}
                </td>

                <td className="px-4 py-4 text-right text-sm text-black/70">
                  {workflow.quantity}
                </td>

                <td className="px-4 py-4 text-right text-sm text-black/70">
                  {formatMoney(workflow.baseAmount)}
                </td>

                <td className="px-4 py-4 text-right text-sm text-red-600">
                  {formatMoney(workflow.discountAmount)}
                </td>

                <td className="px-4 py-4 text-right text-sm font-semibold text-black">
                  {formatMoney(workflow.finalAmount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-5 flex justify-end border-t border-black/10 pt-5">
        <div className="w-full max-w-sm space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-black/45">
              Total Base Amount
            </span>

            <span className="font-medium">
              {formatMoney(
                clientFile.fileWorkflows.reduce(
                  (total, workflow) =>
                    total + Number(workflow.baseAmount),
                  0
                )
              )}
            </span>
          </div>

          <div className="flex justify-between text-sm">
            <span className="text-black/45">
              Total Discount
            </span>

            <span className="font-medium text-red-600">
              {formatMoney(
                clientFile.fileWorkflows.reduce(
                  (total, workflow) =>
                    total + Number(workflow.discountAmount),
                  0
                )
              )}
            </span>
          </div>

          <div className="flex justify-between border-t border-black/10 pt-3">
            <span className="text-sm font-semibold">
              Total Service Amount
            </span>

            <span className="text-base font-semibold">
              {formatMoney(
                clientFile.fileWorkflows.reduce(
                  (total, workflow) =>
                    total + Number(workflow.finalAmount),
                  0
                )
              )}
            </span>
          </div>
        </div>
      </div>
    </>
  )}
</div>

</>}
        <FileFinance key={clientFile.id}
          payment={showFinance ? {
            fileId: clientFile.id,
            canRecord: permits(accessActor, "finance.payments.create"),
            canRefund: permits(accessActor, "finance.payments.refund"),
            canReverse: permits(accessActor, "finance.payments.reverse"),
            canAddCharges: permits(accessActor, "finance.charges.manage"),
          } : null}
          expenses={showFileExpenses ? {
            fileId: clientFile.id,
            fileNumber: clientFile.fileNumber,
            canManage: permits(accessActor, "finance.expenses.manage"),
            expenses: expenseRows.map(({ expenseDate, amount, ...row }) => ({ ...row, date: expenseDate.toISOString(), amount: amount.toString() })),
            total: expenseTotals?._sum.amount?.toString() ?? "0",
          } : null}
        />
      </section>
    </main>
  );
}

/* --------------------------------------------------
   Info Item
-------------------------------------------------- */

function InfoItem({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-black/35">
        {label}
      </p>

      <p className="mt-1 text-sm font-medium text-black/75">
        {value}
      </p>
    </div>
  );
}

/* --------------------------------------------------
   Workflow Task Row
-------------------------------------------------- */

function WorkflowTaskRow({
  taskId,
  accessActor,
  effectiveStaffId,
  stepNumber,
  title,
  description,
  status,
  assignedStaffId,
  inheritedStaffName,
  subTasks,
  effectiveStepStaff,
}: {
  taskId: number;
  accessActor: AccessActor;
  effectiveStaffId: number | null | undefined;
  stepNumber: number;
  title: string;
  description: string | null;
  status:
    | "PENDING"
    | "ACTIVE"
    | "ON_HOLD"
    | "COMPLETED"
    | "CANCELLED";
  assignedStaffId: number | null;
  inheritedStaffName: string;
  subTasks: {
    id: number;
    status: string;
    assignedStaffId: number | null;
    assignedStaff: {
      id: number;
      name: string;
    } | null;
    workflowSubTask: {
      id: number;
      subTaskNumber: number;
      title: string;
      description: string | null;
      defaultStaffId: number | null;
      defaultStaff: {
        id: number;
        name: string;
      } | null;
    };
  }[];
  effectiveStepStaff: string;
}) {
  const isActive = status === "ACTIVE";
  const isCompleted = status === "COMPLETED";

  return (
    <div
      className={`rounded-lg border p-3 transition ${
        isActive
          ? "border-[#f9a800]/50 bg-[#fffaf0]"
          : "border-black/10 bg-white"
      }`}
    >
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(260px,340px)] sm:items-start sm:gap-5">
        {/* Step information */}
        <div className="flex min-w-0 items-start gap-3">
          {canUpdateWorkflowTask(accessActor, effectiveStaffId) && <WorkflowTaskCheckbox taskId={taskId} status={status} />}

          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
              isCompleted
                ? "bg-black text-[#f9a800]"
                : isActive
                  ? "bg-[#f9a800] text-black"
                  : "bg-black/[0.05] text-black/45"
            }`}
          >
            {isCompleted ? "✓" : stepNumber}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold leading-5">
                  {title}
                </h3>

                {description && (
                  <p className="mt-0.5 text-[10px] leading-4 text-black/40">
                    {description}
                  </p>
                )}
              </div>

              <div className="shrink-0">
                <TaskStatusBadge status={status} />
              </div>
            </div>

            {/* Subtasks */}
            {subTasks.length > 0 && (
              <div className="mt-3 border-l-2 border-black/5 pl-3">
                <p className="mb-1.5 text-[8px] font-semibold uppercase tracking-wider text-black/25">
                  Sub Tasks
                </p>

                <div className="space-y-1.5">
                  {subTasks.map((subTask) => {
                    const effectiveSubTaskStaff =
                      subTask.assignedStaff?.name ||
                      subTask.workflowSubTask.defaultStaff?.name ||
                      effectiveStepStaff;

                    return (
                      <div
                        key={subTask.id}
                        className="rounded-md bg-[#fafaf9] px-2.5 py-2"
                      >
                        <div className="flex items-start gap-2.5">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-black/[0.04] text-[8px] font-medium text-black/40">
                            {subTask.workflowSubTask.subTaskNumber}
                          </span>

                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-medium text-black/65">
                              {subTask.workflowSubTask.title}
                            </p>

                            {subTask.workflowSubTask.description && (
                              <p className="mt-0.5 text-[8px] leading-3.5 text-black/35">
                                {subTask.workflowSubTask.description}
                              </p>
                            )}

                            <WorkflowSubTaskStaffAssignment
                              subTaskId={subTask.id}
                              assignedStaffId={subTask.assignedStaffId}
                              inheritedStaffName={effectiveSubTaskStaff}
                              status={subTask.status}
                              canAssign={permits(accessActor, "files.assign")}
                              canUpdate={canUpdateWorkflowTask(accessActor, subTask.assignedStaffId ?? subTask.workflowSubTask.defaultStaffId ?? effectiveStaffId)}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Step staff assignment - use the otherwise empty right side */}
        <div className="sm:border-l sm:border-black/10 sm:pl-4">
          {permits(accessActor, "files.assign") ? <StepStaffAssignment
            taskId={taskId}
            assignedStaffId={assignedStaffId}
            inheritedStaffName={inheritedStaffName}
            compact
          /> : <span className="text-xs text-black/60">{effectiveStepStaff}</span>}
        </div>
      </div>
    </div>
  );
}


/* --------------------------------------------------
   Document Status Badge
-------------------------------------------------- */

function DocumentStatusBadge({
  status,
}: {
  status: string;
}) {
  const statusClass =
    status === "IN_PROGRESS"
      ? "bg-[#f9a800]/15 text-black"
      : status === "COMPLETED"
      ? "bg-black text-white"
      : status === "CANCELLED"
      ? "bg-black/[0.08] text-black/45"
      : "bg-black/[0.04] text-black/50";

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[9px] font-semibold ${statusClass}`}
    >
      {formatStatus(status)}
    </span>
  );
}

/* --------------------------------------------------
   File Status Badge
-------------------------------------------------- */

function FileStatusBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex w-fit shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-white px-3.5 py-2 text-xs font-bold text-[#173b2d] shadow-sm">
      <span className="font-semibold">File status:</span>
      {label}
    </span>
  );
}

/* --------------------------------------------------
   Task Status Badge
-------------------------------------------------- */

function TaskStatusBadge({
  status,
}: {
  status:
    | "PENDING"
    | "ACTIVE"
    | "ON_HOLD"
    | "COMPLETED"
    | "CANCELLED";
}) {
  const statusClass =
    status === "ACTIVE"
      ? "bg-[#f9a800]/15 text-black"
      : status === "COMPLETED"
      ? "bg-black text-white"
      : status === "CANCELLED"
      ? "bg-black/[0.08] text-black/45"
      : "bg-black/[0.04] text-black/50";

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusClass}`}
    >
      {formatStatus(status)}
    </span>
  );
}

/* --------------------------------------------------
   Status Formatter
-------------------------------------------------- */

function formatStatus(status: string) {
  return status
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}

/* --------------------------------------------------
   Date Formatter
-------------------------------------------------- */

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatMoney(value: unknown) {
  const amount = Number(String(value));

  return amount.toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
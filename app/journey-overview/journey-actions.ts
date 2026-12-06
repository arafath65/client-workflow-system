import type { JourneyStop } from "./JourneyTimeline";
import { getFileStatusBadge } from "@/lib/client-file-filters";
import type { Prisma } from "@/generated/prisma/client";
import { permits, type AccessActor } from "@/lib/access-policy";
import { deliveryStatus } from "@/lib/delivery-labels";
import { fileBilling } from "@/lib/file-billing";
import { formatCallback, officeDay, openStatuses, statuses } from "@/lib/follow-up-labels";
import { prisma } from "@/lib/prisma";

const taskSelect = {
  id: true, status: true, workflowStep: { select: { title: true, stepNumber: true } }, assignedStaff: { select: { name: true } },
  subTasks: { select: { id: true, status: true, workflowSubTask: { select: { title: true } }, assignedStaff: { select: { name: true } } }, orderBy: { id: "asc" } },
} as const satisfies Prisma.WorkflowTaskSelect;
const fileSelect = {
  id: true, status: true, fileNumber: true, title: true, closedAt: true, deliveryReadyAt: true, deliveredOn: true, client: { select: { name: true } },
  fileWorkflows: { orderBy: { id: "asc" }, select: {
    startedAt: true, assignedStaff: { select: { name: true } }, tasks: { select: taskSelect, orderBy: [{ fileWorkflowDocumentId: "asc" }, { workflowStep: { stepNumber: "asc" } }, { id: "asc" }] },
  } },
} as const satisfies Prisma.ClientFileSelect;
type Job = Prisma.ClientFileGetPayload<{ select: typeof fileSelect }>;
type Billing = ReturnType<typeof fileBilling>;
const money = new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" });
const date = (value: Date | null) => value ? formatCallback(value.toISOString().slice(0, 10)) : "Not recorded";
function buildStops({ enquiry, job, bill, finance, hasPaymentHistory, today }: {
  job: Job | null; bill?: Billing; finance: boolean; hasPaymentHistory: boolean; today: Date;
  enquiry?: { id: number; status: keyof typeof statuses; callbackOn: Date | null; quoteSentOn: Date | null; invoiceSentOn?: Date | null; assignedStaff: { name: string } | null };
}) {
  const steps = job?.fileWorkflows.flatMap((workflow) => workflow.tasks.map((task) => ({ ...task, owner: task.assignedStaff?.name ?? workflow.assignedStaff?.name }))) ?? [];
  const complete = steps.filter((step) => step.status === "COMPLETED").length;
  const next = job?.status === "OPEN" || job?.status === "CANCELLED" || job?.status === "COMPLETED" ? undefined :
    steps.find((step) => step.status === "ACTIVE") ?? steps.find((step) => step.status === "ON_HOLD") ?? steps.find((step) => step.status === "PENDING");
  const nextSub = next?.subTasks.find((sub) => sub.status === "ACTIVE") ?? next?.subTasks.find((sub) => sub.status === "PENDING" || sub.status === "ON_HOLD");
  const person = nextSub?.assignedStaff?.name ?? next?.owner ?? enquiry?.assignedStaff?.name ??
    job?.fileWorkflows.find((workflow) => workflow.assignedStaff)?.assignedStaff?.name ?? "Unassigned";
  const callback = enquiry?.callbackOn;
  const overdue = !!(callback && enquiry && (openStatuses as readonly string[]).includes(enquiry.status) && callback < today);
  const enquiryStage = enquiry ? statuses[enquiry.status] : "No linked enquiry";
  const quoted = enquiry?.quoteSentOn ?? null;
  const callbackText = callback ? (overdue ? "Overdue: " : "") + date(callback) : "None scheduled";
  const booking = (job && enquiry) || enquiry?.status === "ACCEPTED" || enquiry?.status === "CONVERTED" ? "Accepted" :
    enquiry?.status === "REJECTED" ? "Declined" : enquiry?.status === "CLOSED" ? "Enquiry closed" :
      enquiry ? "Awaiting confirmation" : "No linked enquiry";
  const jobLink = job ? { href: "/files/" + job.id, label: "Open job file" } : undefined;
  const enquiryLink = enquiry ? { href: "/follow-ups/" + enquiry.id, label: "Open enquiry" } : undefined;
  const fileStatus = job ? getFileStatusBadge(job).label : "No job file";
  const workflowStatus = !job ? "No job file" : job.status === "COMPLETED" ? "Work done" :
    job.status === "OPEN" ? "Not started" : getFileStatusBadge(job).label;
  const delivery = job ? deliveryStatus(job.status, !!job.deliveryReadyAt, !!job.deliveredOn) : "No job file";
  const stepStatus = (value: string) => ({ ACTIVE: "In progress", PENDING: "Pending", ON_HOLD: "On hold",
    COMPLETED: "Completed", CANCELLED: "Cancelled" }[value] ?? value);
  const stops: JourneyStop[] = [
    { icon: "enquiry", title: "Enquiry", summary: enquiryStage, tone: enquiry ? "current" : "waiting",
      details: [{ label: "Enquiry stage", value: enquiryStage }, { label: "Next callback", value: callbackText },
        { label: "Enquiry owner", value: enquiry?.assignedStaff?.name ?? "Unassigned" }], link: enquiryLink },
    { icon: "quote", title: "Quotation", summary: quoted ? "Sent " + date(quoted) : "Not recorded", tone: quoted ? "done" : "waiting",
      details: [{ label: "Quotation sent", value: date(quoted) }, { label: "Enquiry stage", value: enquiryStage }], link: enquiryLink },
    { icon: "booking", title: "Booking", summary: booking, tone: booking === "Accepted" ? "done" : overdue || booking === "Declined" ? "attention" : "waiting",
      details: [{ label: "Customer decision", value: booking }, { label: "Next callback", value: callbackText }], link: enquiryLink },
    { icon: "file", title: "Job file", summary: job?.fileNumber ?? "Not created", tone: job ? "done" : "waiting",
      details: [{ label: "Job number", value: job?.fileNumber ?? "Not created" }, { label: "File status", value: fileStatus },
        { label: "Responsible staff", value: person }], link: jobLink },
    finance ? { icon: "payment", title: "Payments", summary: bill ? bill.outstanding > 0 ? money.format(bill.outstanding) + " due" : job?.status === "CANCELLED" ? "Cancelled" : "No balance due" : "No job file",
      tone: bill ? bill.outstanding > 0 ? "attention" : job?.status === "CANCELLED" ? "waiting" : "done" : "waiting",
      details: [{ label: "Invoice sent", value: date(enquiry?.invoiceSentOn ?? null) },
        { label: "Total amount", value: bill ? money.format(bill.totalAmount) : "Not available" },
        { label: "Total paid", value: bill ? money.format(bill.totalPaid) : "Not available" },
        { label: "Outstanding", value: bill ? money.format(bill.outstanding) : "Not available" }], link: jobLink }
      : { icon: "staff", title: "Assignment", summary: person, tone: person === "Unassigned" ? "waiting" : "current",
        details: [{ label: "Responsible staff", value: person }], link: jobLink ?? enquiryLink },
    { icon: "workflow", title: "Workflow", summary: steps.length ? complete + " of " + steps.length + " steps done" : workflowStatus,
      tone: job?.status === "COMPLETED" ? "done" : job?.status === "IN_PROGRESS" ? "current" : "waiting",
      details: [{ label: "Work status", value: workflowStatus }, { label: "Progress", value: complete + " of " + steps.length + " steps" },
        { label: "Current / next step", value: next ? next.workflowStep.title + (nextSub ? " / " + nextSub.workflowSubTask.title : "") : "No active step" },
        { label: "Responsible staff", value: person }],
      steps: steps.map((step) => ({ id: step.id, title: step.workflowStep.title, detail: stepStatus(step.status) + (step.owner ? " · " + step.owner : ""),
        subtasks: step.subTasks.map((sub) => sub.workflowSubTask.title + " · " + stepStatus(sub.status) + (sub.assignedStaff ? " · " + sub.assignedStaff.name : "")) })), link: jobLink },
    { icon: "delivery", title: "Delivery", summary: delivery, tone: job?.deliveredOn ? "done" : job?.deliveryReadyAt ? "current" : "waiting",
      details: [{ label: "Delivery status", value: delivery }, { label: "Ready since", value: date(job?.deliveryReadyAt ?? null) },
        { label: "Delivered on", value: date(job?.deliveredOn ?? null) }], link: jobLink },
    { icon: "finish", title: "Completion", summary: fileStatus, tone: job?.closedAt ? "done" : job?.deliveredOn ? "current" : "waiting",
      details: [{ label: "File status", value: fileStatus }, { label: "Completed on", value: date(job?.closedAt ?? null) },
        ...(finance && bill && job?.status !== "CANCELLED" ? [{ label: "Outstanding", value: money.format(bill.outstanding) }] : [])], link: jobLink },
  ];
  const reached = stops.filter((stop) => {
    switch (stop.icon) {
      case "enquiry": return Boolean(enquiry);
      case "quote": return Boolean(quoted);
      case "booking": return booking === "Accepted" || booking === "Declined";
      case "file": return Boolean(job);
      case "payment": return Boolean(enquiry?.invoiceSentOn || bill?.totalPaid || hasPaymentHistory);
      case "staff": return Boolean(job && person !== "Unassigned");
      case "workflow": return Boolean(job && (
        job.status === "IN_PROGRESS" || job.status === "COMPLETED" ||
        job.fileWorkflows.some((workflow) => workflow.startedAt) ||
        steps.some((step) => step.status === "ACTIVE" || step.status === "COMPLETED" || step.status === "ON_HOLD")
      ));
      case "delivery": return Boolean(job?.deliveredOn || (job?.status === "COMPLETED" && job.deliveryReadyAt));
      case "finish": return Boolean(job?.status === "COMPLETED" && job.closedAt);
    }
  });
  const note = job?.status === "CANCELLED" ? "File cancelled" :
    job?.deliveredOn && !job.closedAt
      ? finance && bill && bill.outstanding > 0.004
        ? "File open · " + money.format(bill.outstanding) + " outstanding"
        : "File open · Awaiting final completion"
      : !job && booking === "Accepted" ? "Job file not created" : undefined;
  return { stops: reached, note };
}

export type JourneyKind = "enquiry" | "direct";

export async function loadJourneyDetails(kind: JourneyKind, id: number, actor: AccessActor) {
  if (!Number.isSafeInteger(id) || id < 1 || (kind !== "enquiry" && kind !== "direct")) return null;
  const finance = permits(actor, "finance.payments.view");
  const enquiry = kind === "enquiry" ? await prisma.followUp.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true, status: true, callbackOn: true, quoteSentOn: true,
      ...(finance ? { invoiceSentOn: true } : {}),
      assignedStaff: { select: { name: true } },
      file: { select: fileSelect },
    },
  }) : null;
  if (kind === "enquiry" && !enquiry) return null;

  const job = kind === "direct" ? await prisma.clientFile.findFirst({
    where: { id, followUp: { is: null } }, select: fileSelect,
  }) : enquiry?.file ?? null;
  if (kind === "direct" && !job) return null;

  const amounts = finance && job ? await prisma.clientFile.findUnique({
    where: { id: job.id }, select: {
      status: true, fileWorkflows: { select: { finalAmount: true } }, charges: { select: { totalAmount: true } },
      payments: { select: { status: true, amount: true, refunds: { select: { amount: true } } } },
    },
  }) : null;
  const today = new Date(officeDay() + "T00:00:00.000Z");
  return {
    ...buildStops({ enquiry: enquiry ?? undefined, job, finance, bill: amounts ? fileBilling(amounts) : undefined,
      hasPaymentHistory: amounts?.payments.some((payment) => payment.status === "CLEARED" || payment.status === "REFUNDED") ?? false, today }),
    enquiryHref: enquiry ? "/follow-ups/" + enquiry.id : null,
    job: job ? { href: "/files/" + job.id, fileNumber: job.fileNumber } : null,
  };
}

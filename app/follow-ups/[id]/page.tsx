import Link from "next/link";
import { notFound } from "next/navigation";
import Navigation from "@/app/components/Navigation";
import { authorizeBusinessPage } from "@/lib/business-access";
import { permits } from "@/lib/access-policy";
import { prisma } from "@/lib/prisma";
import { FOLLOW_UP, FOLLOW_UP_INVOICES, matchingClients } from "@/lib/follow-ups";
import { formatCallback, officeDay, openStatuses, sources, statuses } from "@/lib/follow-up-labels";
import { TransferToClient, DispatchRecorder, EnquiryEditor, FollowUpControls } from "../FollowUpActions";
import styles from "../follow-up.module.css";
import DeliveryPanel from "@/app/components/DeliveryPanel";
import JourneyPayment from "../JourneyPayment";

const timeFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Colombo" });
function noteFrom(metadata: string | null) {
  try { const note = JSON.parse(metadata ?? "null")?.note; return typeof note === "string" ? note : null; } catch { return null; }
}

export default async function EnquiryPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ before?: string }> }) {
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!/^[1-9]\d*$/.test(rawId) || id > 2147483647) notFound();
  const actor = await authorizeBusinessPage("/follow-ups/" + id);
  const canAssign = permits(actor, "followups.assign");
  const canContact = permits(actor, "followups.contact");
  const canEdit = permits(actor, "followups.edit");
  const canViewFiles = permits(actor, "files.view");
  const canViewFinance = canViewFiles && permits(actor, "finance.payments.view");
  const canRecordInvoice = canEdit && canViewFinance && permits(actor, "finance.payments.create");
  const canTransfer = permits(actor, "followups.convert") && permits(actor, "clients.view");
  const canOpenClient = canViewFiles && permits(actor, "clients.view");
  const { before } = await searchParams;
  const cursor = typeof before === "string" && /^[1-9]\d{0,9}$/.test(before) && Number(before) <= 2147483647 ? Number(before) : undefined;
  const [enquiry, history, staff] = await Promise.all([
    prisma.followUp.findUnique({ where: { id }, include: { assignedStaff: { select: { name: true, status: true } },
      workflowTemplate: { select: { name: true, status: true } },
      file: canViewFiles ? { select: { id: true, fileNumber: true, status: true, deliveryReadyAt: true, deliveredOn: true, deliveryMethod: true, deliveryReference: true, deliveryHandedBy: true, deliveryRecordedBy: true } } : false } }),
    prisma.auditLog.findMany({ where: { module: { in: [FOLLOW_UP, ...(canViewFinance ? [FOLLOW_UP_INVOICES] : []), ...(canViewFiles ? ["FOLLOW_UP_DELIVERY"] : [])] }, entity: "FOLLOW_UP", entityId: id, ...(cursor !== undefined ? { id: { lt: cursor } } : {}) },
      take: 31, orderBy: { id: "desc" }, select: { id: true, description: true, metadata: true, createdAt: true, user: { select: { username: true } } } }),
    canAssign ? prisma.staff.findMany({ where: { status: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : Promise.resolve([]),
  ]);
  if (!enquiry || (enquiry.deletedAt && !permits(actor, "followups.delete"))) notFound();
  const deleted = !!enquiry.deletedAt;
  const canManageDelivery = permits(actor, "files.delivery.manage");
  const deliveryStaffNames = canManageDelivery && enquiry.file?.status === "COMPLETED" && enquiry.file.deliveryReadyAt && !enquiry.file.deliveredOn
    ? [...new Set((canAssign ? staff : await prisma.staff.findMany({ where: { status: true }, select: { name: true }, orderBy: { name: "asc" } })).map(({ name }) => name.trim()).filter(Boolean))]
    : [];
  const [matches, serviceTypes] = await Promise.all([
    canTransfer && enquiry.status === "ACCEPTED" && !enquiry.transferredAt
      ? enquiry.clientId ? prisma.client.findUnique({ where: { id: enquiry.clientId }, select: { id: true, name: true, status: true } })
        .then((client) => client ? [{ id: client.id, name: client.name, active: client.status }] : [])
        : matchingClients(prisma, enquiry.phone, enquiry.whatsapp)
      : [],
    canEdit && enquiry.status !== "CONVERTED" ? prisma.workflowTemplate.findMany({ where: { status: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }) : [],
  ]);
  const relatedWhere = { deletedAt: null, id: { not: id },
    ...(enquiry.clientId ? { clientId: enquiry.clientId } : { clientId: null, phone: enquiry.phone }) };
  const [related, relatedCount] = await Promise.all([
    prisma.followUp.findMany({ where: relatedWhere, orderBy: [{ updatedAt: "desc" }, { id: "desc" }], take: 12,
      select: { id: true, service: true, status: true } }),
    prisma.followUp.count({ where: relatedWhere }),
  ]);
  const tasks = enquiry.file && canViewFiles ? await prisma.workflowTask.findMany({
    where: { fileWorkflow: { clientFileId: enquiry.file.id } },
    orderBy: [{ fileWorkflowId: "asc" }, { fileWorkflowDocumentId: "asc" }, { workflowStep: { stepNumber: "asc" } }, { id: "asc" }],
    select: { id: true, status: true, assignedStaff: { select: { name: true } }, workflowStep: { select: { title: true } },
      fileWorkflowDocument: { select: { documentName: true, languageName: true } },
      subTasks: { orderBy: { id: "asc" }, select: { id: true, status: true, workflowSubTask: { select: { title: true } }, assignedStaff: { select: { name: true } } } } },
  }) : [];
  const total = tasks.length;
  const complete = tasks.filter((task) => task.status === "COMPLETED").length;
  const current = tasks.find((task) => task.status === "ACTIVE") ?? tasks.find((task) => task.status === "ON_HOLD") ?? tasks.find((task) => task.status === "PENDING");
  const date = enquiry.callbackOn?.toISOString().slice(0, 10) ?? null;
  const callbackOverdue = !!(date && date < officeDay() && (openStatuses as readonly string[]).includes(enquiry.status));
  const dayOf = (value: Date | null) => value ? formatCallback(value.toISOString().slice(0, 10)) : "Not recorded";
  const initial = { id, name: enquiry.name, service: enquiry.service, workflowTemplateId: enquiry.workflowTemplateId, phone: enquiry.phone, whatsapp: enquiry.whatsapp, email: enquiry.email, source: enquiry.source };
  return <main className={styles.workspace}>
    <Navigation currentPage="follow-ups" />
    <section className={styles.container}>
      <Link href="/follow-ups" className={styles.back}>← Customer Follow-up</Link>
      <div className={styles.hero + " workspace-hero"}>
        <div className="workspace-hero-copy"><p className={styles.eyebrow}>ENQUIRY #{id} · {sources[enquiry.source]}</p><h1>{enquiry.name}</h1><p>{enquiry.service}</p>{enquiry.workflowTemplate && <p>Service type: {enquiry.workflowTemplate.name}{!enquiry.workflowTemplate.status ? " (inactive)" : ""}</p>}</div>
        <div className={styles.heroActions}>
          {!deleted && <a className={styles.heroLink + " hero-outline"} href={"tel:" + enquiry.phone}>Call</a>}
          {!deleted && enquiry.whatsapp && <a className={styles.heroLink + " hero-outline"} href={"https://wa.me/" + enquiry.whatsapp.slice(1)} target="_blank" rel="noreferrer">WhatsApp</a>}
          {!deleted && canEdit && enquiry.status !== "CONVERTED" && <EnquiryEditor key={enquiry.updatedAt.toISOString()} initial={initial} serviceTypes={serviceTypes} staff={[]} canAssign={false} canContact={false} />}
        </div>
      </div>
      <div className={styles.detailLayout}>
        <section className={styles.panel}>
          <p className={styles.eyebrow}>NEXT STEPS</p><h2>Customer Journey</h2>
          <div className={styles.summary}>
            <div><span>Status</span><strong className={styles.badge} data-status={deleted ? "CLOSED" : enquiry.status}>{deleted ? "Deleted" : statuses[enquiry.status]}</strong></div>
            <div><span>Callback</span><strong>{callbackOverdue ? "Overdue: " : ""}{formatCallback(date)}</strong></div>
            <div><span>Assigned to</span><strong>{enquiry.assignedStaff ? enquiry.assignedStaff.name + (enquiry.assignedStaff.status ? "" : " (inactive)") : "Unassigned"}</strong></div>
            <div><span>Phone</span><strong>{enquiry.phone}</strong></div>
          <div><span>WhatsApp</span><strong>{enquiry.whatsapp ?? "Not provided"}</strong></div>
            {enquiry.email && <div><span>Email</span><strong>{enquiry.email}</strong></div>}
          </div>
          <dl className={styles.journeySteps} aria-label="Service milestones">
            <div><dt>Enquiry received</dt><dd>{timeFormat.format(enquiry.createdAt)}</dd></div>
            <div><dt>Quotation sent</dt><dd>{dayOf(enquiry.quoteSentOn)}</dd></div>
            <div><dt>Booking</dt><dd>{enquiry.status === "ACCEPTED" || enquiry.status === "CONVERTED" ? "Accepted / booked" : "Not booked"}</dd></div>
            {canViewFinance && <div><dt>Invoice sent</dt><dd>{dayOf(enquiry.invoiceSentOn)}</dd></div>}
          </dl>
          {!deleted && canEdit && (openStatuses as readonly string[]).includes(enquiry.status) && <DispatchRecorder id={id} kind="quote" />}
          {canRecordInvoice && enquiry.file && <DispatchRecorder id={id} kind="invoice" />}
          {deleted && <p className={styles.muted}>This enquiry was deleted on {dayOf(enquiry.deletedAt)}. It is read-only.</p>}
          {!deleted && <FollowUpControls id={id} status={enquiry.status} callback={date} assigned={enquiry.assignedStaffId}
            staff={staff} canEdit={canEdit} canAssign={canAssign} canContact={canContact} />}
          {canTransfer && enquiry.status === "ACCEPTED" && !enquiry.transferredAt && <TransferToClient id={id} matches={matches} linked={!!enquiry.clientId} canCreateClient={permits(actor, "clients.create")} />}
          {enquiry.transferredAt && enquiry.clientId && !enquiry.fileId && <div className={styles.convert}>
            <p className={styles.eyebrow}>TRANSFER COMPLETE</p><h3>Client profile linked</h3>
            <p>No job file has been created yet.</p>
            {canOpenClient && <Link className={styles.button} href={"/clients/" + enquiry.clientId}>Open client to create job file</Link>}
          </div>}
          {enquiry.file && canViewFiles && <div className={styles.convert}>
            <p className={styles.eyebrow}>LINKED WORKFLOW</p>
            <h3><Link href={"/files/" + enquiry.file.id}>Job {enquiry.file.fileNumber} →</Link></h3>
            <p>{enquiry.file.status.replaceAll("_", " ").toLowerCase()} · {complete} of {total} tasks completed</p>
            {total > 0 && <progress aria-label="Workflow tasks completed" value={complete} max={total} />}
            {current && enquiry.file.status !== "CANCELLED" && <p><strong>{current.status === "PENDING" ? "Next step" : "Current step"}:</strong> {current.workflowStep.title} ({current.assignedStaff?.name ?? "Unassigned"})</p>}
          </div>}
          {enquiry.file && <div style={{ marginTop: 12 }}><DeliveryPanel fileId={enquiry.file.id} status={enquiry.file.status} ready={!!enquiry.file.deliveryReadyAt}
            deliveredOn={enquiry.file.deliveredOn?.toISOString().slice(0, 10) ?? null} method={enquiry.file.deliveryMethod}
            handedBy={enquiry.file.deliveryHandedBy} reference={enquiry.file.deliveryReference} recordedBy={enquiry.file.deliveryRecordedBy}
            canManage={canManageDelivery} staffNames={deliveryStaffNames} /></div>}
          {enquiry.file && canViewFinance && <JourneyPayment fileId={enquiry.file.id} />}
        </section>
        <section className={styles.panel}>
          <p className={styles.eyebrow}>CUSTOMER TIMELINE</p><h2>Activity & notes</h2>
          {history.length === 0 && <p className={styles.muted}>No activity on this page.</p>}
          <ol className={styles.timeline}>{history.slice(0, 30).map((entry) => (
            <li key={entry.id}><strong>{entry.description}</strong><small>{entry.user.username} · {timeFormat.format(entry.createdAt)}</small>
              {noteFrom(entry.metadata) && <p>{noteFrom(entry.metadata)}</p>}</li>
          ))}</ol>
          {history.length > 30 && <Link className={styles.button} href={"?before=" + history[29].id}>Older activity</Link>}
          {cursor && <Link className={styles.button} href={"/follow-ups/" + id}>Latest activity</Link>}
        </section>
      </div>
      {related.length > 0 && <section className={styles.panel} style={{ marginTop: 16 }}>
        <p className={styles.eyebrow}>SERVICES</p><h2>{enquiry.clientId ? "Other services for this client" : "Other enquiries with this phone number"}</h2>
        {!enquiry.clientId && <p className={styles.muted}>A shared phone number does not confirm the same customer.</p>}
        <ul className={styles.journeyTasks}>{related.map((item) => <li key={item.id}>
          <Link className={styles.cardLink} href={"/follow-ups/" + item.id}>{item.service}</Link>{" | "}{statuses[item.status]}
        </li>)}</ul>
        {relatedCount > related.length && <Link className={styles.cardLink} href={"/follow-ups?q=" + encodeURIComponent(enquiry.phone)}>Search enquiries by phone</Link>}
      </section>}
      {tasks.length > 0 && <section className={styles.panel} style={{ marginTop: 16 }}>
        <p className={styles.eyebrow}>STAFF MONITORING</p><h2>Workflow steps</h2>
        <ol className={styles.journeyTasks}>
          {tasks.map((task) => <li key={task.id}><strong>{task.workflowStep.title}</strong>
            {task.fileWorkflowDocument && <> ({[task.fileWorkflowDocument.documentName, task.fileWorkflowDocument.languageName].filter(Boolean).join(" / ")})</>}
            {" | "}{task.status.replaceAll("_", " ").toLowerCase()}{" | "}{task.assignedStaff?.name ?? "Unassigned"}
            {task.subTasks.length > 0 && <ul>{task.subTasks.map((sub) => <li key={sub.id}>
              {sub.workflowSubTask.title}{" | "}{sub.status.replaceAll("_", " ").toLowerCase()}{" | "}{sub.assignedStaff?.name ?? "Unassigned"}
            </li>)}</ul>}
          </li>)}
        </ol>
      </section>}
    </section>
  </main>;
}

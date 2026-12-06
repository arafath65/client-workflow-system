import Link from "next/link";
import Navigation from "@/app/components/Navigation";
import { authorizeBusinessPage } from "@/lib/business-access";
import { permits } from "@/lib/access-policy";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { formatCallback, officeDay, openStatuses, protectedEnquiryActions, sources, statuses } from "@/lib/follow-up-labels";
import { EnquiryEditor } from "./FollowUpActions";
import EnquiryCardActions from "./EnquiryCardActions";
import EnquirySearch from "./EnquirySearch";
import { FOLLOW_UP } from "@/lib/follow-ups";
import styles from "./follow-up.module.css";

const filters = { all: "Open Enquiries", today: "Call Today", late: "Overdue Calls", quote: "Quote Sent", waiting: "Waiting for Reply", accepted: "Ready to Transfer", declined: "Declined", upcoming: "Upcoming Calls", deleted: "Deleted enquiries" } as const;
type Filter = keyof typeof filters;
const pageSize = 18;

export default async function FollowUpsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await authorizeBusinessPage("/follow-ups");
  const query = await searchParams;
  const canDelete = permits(actor, "followups.delete");
  const filter: Filter = typeof query.filter === "string" && Object.hasOwn(filters, query.filter) && (query.filter !== "deleted" || canDelete) ? query.filter as Filter : "all";
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 160) : "";
  const mine = query.mine === "1" && !!actor.staffId;
  const rawCustomer = typeof query.customer === "string" && /^[1-9][0-9]{0,9}$/.test(query.customer) ? Number(query.customer) : 0;
  const customerId = permits(actor, "clients.view") && permits(actor, "files.view") && rawCustomer <= 2147483647 ? rawCustomer : 0;
  const day = officeDay();
  const today = new Date(day + "T00:00:00.000Z");
  const active = { in: [...openStatuses] };
  const scopes: Record<Filter, Prisma.FollowUpWhereInput> = {
    all: { status: { in: [...openStatuses, "ACCEPTED"] } },
    today: { status: active, callbackOn: today },
    late: { status: active, callbackOn: { lt: today } },
    quote: { status: "QUOTE_SENT" },
    waiting: { status: "WAITING_REPLY" },
    accepted: { status: "ACCEPTED" },
    declined: { status: "REJECTED" },
    upcoming: { status: active, callbackOn: { gt: today } },
    deleted: { deletedAt: { not: null } },
  };
  const digits = search.replace(/\D/g, "");
  const base: Prisma.FollowUpWhereInput = { transferredAt: null, fileId: null, ...(customerId ? { clientId: customerId } : {}), ...(mine ? { assignedStaffId: actor.staffId } : {}),
    ...(search ? { OR: [{ name: { contains: search } }, { service: { contains: search } },
      ...(digits.length >= 3 ? [{ phone: { contains: digits.length === 10 && digits.startsWith("0") ? digits.slice(1) : digits } }, { whatsapp: { contains: digits.length === 10 && digits.startsWith("0") ? digits.slice(1) : digits } }] : [])] } : {}) };
  const activeBase = { ...base, deletedAt: null };
  const where = { AND: [filter === "deleted" ? base : activeBase, scopes[filter]] };
  const canAssign = permits(actor, "followups.assign");
  const canContact = permits(actor, "followups.contact");
  const canCreate = permits(actor, "followups.create");
  const [count, due, late, accepted, staff, serviceTypes] = await Promise.all([
    prisma.followUp.count({ where }),
    prisma.followUp.count({ where: { AND: [activeBase, scopes.today] } }),
    prisma.followUp.count({ where: { AND: [activeBase, scopes.late] } }),
    prisma.followUp.count({ where: { AND: [activeBase, scopes.accepted] } }),
    canAssign ? prisma.staff.findMany({ where: { status: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : Promise.resolve([]),
    canCreate ? prisma.workflowTemplate.findMany({ where: { status: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }) : Promise.resolve([]),
  ] as const);
  const pages = Math.max(1, Math.ceil(count / pageSize));
  const page = Math.min(pages, Math.max(1, typeof query.page === "string" && /^\d+$/.test(query.page) ? Number(query.page) : 1));
  const rows = await prisma.followUp.findMany({ where, skip: (page - 1) * pageSize, take: pageSize,
    orderBy: filter === "deleted" ? [{ deletedAt: "desc" }, { id: "desc" }] : [{ callbackOn: { sort: "asc", nulls: "last" } }, { updatedAt: "desc" }, { id: "desc" }],
    include: { assignedStaff: { select: { name: true } } },
  });
  const candidates = canDelete && filter !== "deleted" ? rows.filter((row) => row.status === "NEW" && !row.clientId && !row.quoteSentOn).map((row) => row.id) : [];
  const started = candidates.length ? await prisma.auditLog.findMany({ where: { module: FOLLOW_UP, entity: "FOLLOW_UP", entityId: { in: candidates }, action: { in: [...protectedEnquiryActions] } }, select: { entityId: true }, distinct: ["entityId"] }) : [];
  const reviewed = new Set(started.map((item) => item.entityId));
  const href = (key: Filter, p = 1, owns = mine) => {
    const params = new URLSearchParams({ filter: key, page: String(p) });
    if (search) params.set("q", search);
    if (customerId) params.set("customer", String(customerId));
    if (owns) params.set("mine", "1");
    return "/follow-ups?" + params.toString();
  };
  return <main className={styles.workspace}>
    <Navigation currentPage="follow-ups" />
    <section className={styles.container}>
      <div className={styles.hero + " workspace-hero"}>
        <div className="workspace-hero-copy"><p className={styles.eyebrow}>CLIENT RELATIONSHIPS</p><h1>Customer Follow-up</h1><p>Track enquiries, quotations and callbacks until the enquiry is transferred to Clients.</p></div>
        {customerId > 0 ? <Link className={styles.heroLink + " hero-outline"} href={"/clients/" + customerId}>Back to customer</Link> : canCreate && <EnquiryEditor returnToQueue staff={staff} canLinkClient={permits(actor, "clients.view")} serviceTypes={serviceTypes} canAssign={canAssign} canContact={canContact} />}
      </div>
      <div className={styles.metrics + " compact-summary compact-summary-follow-up"}>
        <Link href={href("today")} aria-current={filter === "today" ? "true" : undefined}><span>Call Today</span><strong>{due}</strong><small>Callbacks scheduled for today</small></Link>
        <Link href={href("late")} aria-current={filter === "late" ? "true" : undefined}><span>Overdue Calls</span><strong>{late}</strong><small>Callbacks needing attention</small></Link>
        <Link href={href("accepted")} aria-current={filter === "accepted" ? "true" : undefined}><span>Ready to Transfer</span><strong>{accepted}</strong><small>Ready to transfer to Clients</small></Link>
      </div>
      <div className={styles.board}>
        <div className={styles.boardHeader}>
          <div><p className={styles.eyebrow}>ENQUIRY QUEUE</p><h2>{filters[filter]} <span>{count}</span></h2></div>
          <EnquirySearch filter={filter} customerId={customerId} mine={mine} search={search} />
        </div>
        <div className={styles.chips} aria-label="Filter enquiries">
          {customerId > 0 && <Link className={styles.chip} href="/follow-ups">Show all customers</Link>}
          {(Object.keys(filters) as Filter[]).filter((key) => key !== "deleted").map((key) => <Link key={key} href={href(key)} className={styles.chip} aria-current={filter === key ? "true" : undefined}>{filters[key]}</Link>)}
          {actor.staffId && <Link href={href(filter, 1, !mine)} className={styles.chip} aria-current={mine ? "true" : undefined}>Assigned to me</Link>}
          {canDelete && <Link href={href("deleted")} className={styles.chip} aria-current={filter === "deleted" ? "true" : undefined}>{filters.deleted}</Link>}
        </div>
        {rows.length === 0 ? <div className={styles.empty}><strong>{search ? "No matching enquiries" : "Nothing in this queue yet"}</strong><p>{search ? "Try a different name, number or service." : "Use the filters to see another queue, or add your first enquiry."}</p></div> :
          <div className={styles.cards + " " + styles.enquiryCards}>
            {rows.map((row) => {
              const date = row.callbackOn?.toISOString().slice(0, 10) ?? null;
              const open = (openStatuses as readonly string[]).includes(row.status);
              return <details className={styles.card + " " + styles.enquiryCard} key={row.id}>
                <summary className={styles.enquirySummary}>
                  <span className={styles.enquiryHeadline}>
                    <span className={styles.badge} data-status={row.deletedAt ? "CLOSED" : row.status}>{row.deletedAt ? "Deleted" : row.status === "ACCEPTED" ? "Ready to Transfer" : row.status === "QUOTE_SENT" ? "Quote Sent" : row.status === "WAITING_REPLY" ? "Waiting for Reply" : statuses[row.status]}</span>
                    <strong className={styles.enquiryName}>{row.name}</strong>
                    <span className={styles.enquiryService}>{row.service}</span>
                  </span>
                  <svg className={styles.enquiryChevron} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
                </summary>
                <div className={styles.enquiryDetails}>
                  <p className={styles.muted}>Enquiry #{row.id}</p>
                  {permits(actor, "clients.view") && <p className={styles.muted}>{row.clientId ? "Existing client enquiry" : "New client enquiry"}</p>}
                  <p className={styles.muted}>{sources[row.source]}</p>
                  <dl><div><dt>Callback</dt><dd data-urgent={!!(open && date && date < day)}>{date && open && date < day ? "Overdue · " : ""}{formatCallback(date)}</dd></div>
                    <div><dt>Assigned to</dt><dd>{row.assignedStaff?.name ?? "Unassigned"}</dd></div></dl>
                  {row.deletedAt && <p className={styles.muted}>Deleted {formatCallback(row.deletedAt.toISOString().slice(0, 10))}</p>}
                  <EnquiryCardActions id={row.id} name={row.name} canDelete={canDelete && !row.deletedAt && row.status === "NEW" && !row.clientId && !row.quoteSentOn && !reviewed.has(row.id)} />
                </div>
              </details>;
            })}
          </div>}
        {pages > 1 && <div className={styles.pagination}>
          {page > 1 && <Link className={styles.button} href={href(filter, page - 1)}>Previous</Link>}
          <span>Page {page} of {pages}</span>
          {page < pages && <Link className={styles.button} href={href(filter, page + 1)}>Next</Link>}
        </div>}
      </div>
    </section>
  </main>;
}

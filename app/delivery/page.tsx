import Link from "next/link";
import Navigation from "@/app/components/Navigation";
import DeliveryPanel from "@/app/components/DeliveryPanel";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { permits } from "@/lib/access-policy";
import { authorizeBusinessPage } from "@/lib/business-access";
import styles from "@/app/follow-ups/follow-up.module.css";

const labels = { waiting: "Completed, not ready", ready: "Ready for Delivery", delivered: "Delivered" } as const;
type Tab = keyof typeof labels;
const scopes: Record<Tab, Prisma.ClientFileWhereInput> = {
  waiting: { status: "COMPLETED", deliveryReadyAt: null, deliveredOn: null },
  ready: { status: "COMPLETED", deliveryReadyAt: { not: null }, deliveredOn: null },
  delivered: { deliveredOn: { not: null } },
};
const tabs = Object.keys(labels) as Tab[];
const size = 12;

export default async function DeliveryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await authorizeBusinessPage("/delivery");
  const canManage = permits(actor, "files.delivery.manage");
  const query = await searchParams;
  const tab = typeof query.tab === "string" && Object.hasOwn(labels, query.tab) ? query.tab as Tab : "ready";
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const requested = typeof query.page === "string" && /^\d{1,8}$/.test(query.page) ? Number(query.page) : 1;
  const base: Prisma.ClientFileWhereInput = q ? { OR: [
    { fileNumber: { contains: q } }, { title: { contains: q } }, { client: { name: { contains: q } } },
    { deliveryReference: { contains: q } },
  ] } : {};
  const where = (key: Tab): Prisma.ClientFileWhereInput => ({ AND: [base, scopes[key]] });
  const counts = await Promise.all(tabs.map((key) => prisma.clientFile.count({ where: where(key) })));
  const count = counts[tabs.indexOf(tab)];
  const pages = Math.max(1, Math.ceil(count / size));
  const page = Math.max(1, Math.min(requested, pages));
  const rows = await prisma.clientFile.findMany({ where: where(tab), take: size, skip: (page - 1) * size,
    orderBy: tab === "delivered" ? [{ deliveredOn: "desc" }, { id: "desc" }] : [{ completedAt: "asc" }, { id: "asc" }],
    select: { id: true, fileNumber: true, title: true, status: true, deliveryReadyAt: true, deliveredOn: true, deliveryMethod: true,
      deliveryReference: true, deliveryHandedBy: true, deliveryRecordedBy: true, client: { select: { name: true } },
      followUp: permits(actor, "followups.view") ? { select: { id: true } } : false } });
  const deliveryStaffNames = canManage && tab === "ready" && rows.length > 0
    ? [...new Set((await prisma.staff.findMany({ where: { status: true }, select: { name: true }, orderBy: { name: "asc" } })).map(({ name }) => name.trim()).filter(Boolean))]
    : [];
  const href = (key: Tab, number = 1) => "/delivery?" + new URLSearchParams({ tab: key, page: String(number), ...(q ? { q } : {}) });
  return <main className={styles.workspace}>
    <Navigation currentPage="delivery" />
    <section className={styles.container}>
      <header className="workspace-hero workspace-hero-copy"><p className={styles.eyebrow}>Operations</p><h1>Delivery</h1><p>Prepare completed jobs, confirm customer handover, and find past deliveries.</p></header>
      <nav className={styles.metrics + " compact-summary compact-summary-follow-up"} aria-label="Delivery queues">
        {tabs.map((key, index) => <Link key={key} href={href(key)} aria-current={tab === key ? "true" : undefined}>
          <span>{labels[key]}</span><strong>{counts[index]}</strong>
        </Link>)}
      </nav>
      <section className={styles.board}>
        <div className={styles.boardHeader}><h2>{labels[tab]}</h2>
          <form action="/delivery" className={styles.search}>
            <input type="hidden" name="tab" value={tab} />
            <input name="q" aria-label="Search deliveries" placeholder="Customer, service, job or reference" defaultValue={q} maxLength={100} />
            <button type="submit" className={styles.button}>Search</button>
          </form>
        </div>
        {!rows.length ? <p className={styles.empty}>{q ? "No matching jobs in this queue." : "No jobs in this queue."}</p> :
          <div className={styles.cards}>{rows.map((file) => <article className={styles.card} key={file.id}>
            <h3>{file.client.name}</h3><p className={styles.service}>{file.title}</p>
            <div className={styles.chips}><Link className={styles.cardLink} href={"/files/" + file.id}>Job {file.fileNumber}</Link>
              {file.followUp && <Link className={styles.cardLink} href={"/follow-ups/" + file.followUp.id}>Customer journey</Link>}</div>
            <DeliveryPanel fileId={file.id} status={file.status} ready={!!file.deliveryReadyAt} deliveredOn={file.deliveredOn?.toISOString().slice(0, 10) ?? null}
              method={file.deliveryMethod} handedBy={file.deliveryHandedBy} reference={file.deliveryReference} recordedBy={file.deliveryRecordedBy} canManage={canManage} staffNames={deliveryStaffNames} />
          </article>)}</div>}
        {pages > 1 && <nav aria-label="Delivery pages" className={styles.pagination}>
          {page > 1 && <Link className={styles.button} href={href(tab, page - 1)}>Previous</Link>}
          <span>Page {page} of {pages}</span>
          {page < pages && <Link className={styles.button} href={href(tab, page + 1)}>Next</Link>}
        </nav>}
      </section>
    </section>
  </main>;
}

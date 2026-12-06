import Link from "next/link";
import Navigation from "@/app/components/Navigation";
import { authorizeBusinessPage } from "@/lib/business-access";
import { officeDay } from "@/lib/follow-up-labels";
import CustomerJourneyGroup from "./CustomerJourneyGroup";
import { getJourneyGroups, journeyPageSize, type JourneySort, type JourneyStage } from "./journey-groups";
import JourneySearch from "./JourneySearch";
import layout from "@/app/follow-ups/follow-up.module.css";
import styles from "./journey.module.css";

const pageSize = journeyPageSize;
const stages = {
  all: "All journeys", overdue: "Overdue callbacks", waiting: "Waiting for customer",
  booked: "Booked", jobs: "Job file created", direct: "Direct jobs",
} as const;
type Stage = JourneyStage;

export default async function JourneyOverview({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await authorizeBusinessPage("/journey-overview");
  const query = await searchParams;
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const sort: JourneySort = query.sort === "latest" ? "latest" : "oldest";
  const stage = typeof query.stage === "string" && Object.hasOwn(stages, query.stage) ? query.stage as Stage : "all";
  const today = new Date(officeDay() + "T00:00:00.000Z");
  const requested = typeof query.page === "string" && /^\d{1,8}$/.test(query.page) ? Number(query.page) : 1;
  const { groups, total, current, pages } = await getJourneyGroups(stage, sort, q, today, requested);
  const href = (key: Stage, page = 1, order: JourneySort = sort) => "/journey-overview?" + new URLSearchParams({
    stage: key, page: String(page), sort: order, ...(q ? { q } : {}),
  });

  return <main className={layout.workspace}>
    <Navigation currentPage="journey-overview" />
    <section className={layout.container}>
      <header className="workspace-hero workspace-hero-copy"><p className={layout.eyebrow}>Administration</p><h1>Customer Journey Overview</h1>
        <p>Expand a customer card, then choose a service to view its journey.</p></header>
      <section className={layout.board}>
        <div className={layout.boardHeader}>
          <h2>{q ? "Search results" : stage === "direct" ? "Direct jobs" : stage === "all" ? "Customer journeys" : "Service enquiries"} <span>{total}</span></h2>
          <JourneySearch initialQuery={q} />
        </div>
        <nav className={layout.chips} aria-label="Journey filters">
          {(Object.keys(stages) as Stage[]).map((key) => <Link key={key} href={href(key)} prefetch={false} className={layout.chip}
            aria-current={(!q && stage === key) || (q && key === "all") ? "true" : undefined}>{stages[key]}</Link>)}
        </nav>
        {q && <p className={styles.listMeta}>Searching across all enquiries and client files. Clear the search to return to the selected filter.</p>}
        <nav className={styles.sortBar + " flex flex-wrap gap-2 py-2"} aria-label="Sort customers">
          <Link href={href(stage, 1, "oldest")} prefetch={false} className={layout.chip} aria-current={sort === "oldest" ? "true" : undefined}>Oldest first</Link>
          <Link href={href(stage, 1, "latest")} prefetch={false} className={layout.chip} aria-current={sort === "latest" ? "true" : undefined}>Latest first</Link>
        </nav>
        {groups.length ? <>
          <p className={styles.listMeta}>Showing {(current - 1) * pageSize + 1}–{(current - 1) * pageSize + groups.length} of {total} {total === 1 ? "customer" : "customers"}</p>
          <div className="mt-3 grid gap-3" key={stage + ":" + sort + ":" + current + ":" + q}>
            {groups.map((group) => <CustomerJourneyGroup key={group.key} group={group} />)}
          </div>
          <nav aria-label="Journey pages" className={layout.pagination}>
            {current > 1 && <Link href={href(stage, current - 1)} prefetch={false} className={layout.button}>Previous</Link>}
            <span>Page {current} of {pages}</span>
            {current < pages && <Link href={href(stage, current + 1)} prefetch={false} className={layout.button}>Next</Link>}
          </nav>
        </> : <p className={layout.empty}>{q ? "No journeys match this search." : stage === "direct" ? "No direct job files to show." : "No journeys match this view."}</p>}
      </section>
    </section>
  </main>;
}

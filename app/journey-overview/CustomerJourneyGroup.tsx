import JourneyCard from "./JourneyCard";
import type { JourneyGroup as Group } from "./journey-groups";
import styles from "./journey.module.css";
import layout from "@/app/follow-ups/follow-up.module.css";

export default function CustomerJourneyGroup({ group }: { group: Group }) {
  const { name, services } = group;
  if (services.length === 1) return <JourneyCard {...services[0]} name={name} />;
  return <article className={layout.card + " " + styles.journeyCard}>
    <details className={styles.group}>
      <summary className={styles.cardToggle + " flex w-full items-center justify-between gap-3"}>
        <span>
          <span className={styles.cardName + " block"}>{name}</span>
          <span className={styles.serviceTags + " flex flex-wrap gap-2"}>
            {[...new Set(services.map((row) => row.service))].map((service) =>
              <span className={styles.serviceTag} key={service}>{service}</span>)}
          </span>
        </span>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </summary>
      <div className={styles.groupServices + " grid gap-3"}>
        {services.map(({ id, kind, service }) =>
          <JourneyCard key={kind + ":" + id} id={id} kind={kind} name={name} service={service} serviceOnly />)}
      </div>
    </details>
  </article>;
}

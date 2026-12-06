"use client";

import Link from "next/link";
import { useId, useState } from "react";
import JourneyTimeline from "./JourneyTimeline";
import type { loadJourneyDetails, JourneyKind } from "./journey-actions";
import styles from "./journey.module.css";
import layout from "@/app/follow-ups/follow-up.module.css";

type Details = NonNullable<Awaited<ReturnType<typeof loadJourneyDetails>>>;

export default function JourneyCard({ id, kind, name, service, serviceOnly = false }: { id: number; kind: JourneyKind; name: string; service: string; serviceOnly?: boolean }) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [details, setDetails] = useState<Details | null>(null);
  const [error, setError] = useState("");

  async function load() {
    if (loading) return;
    setError("");
    setLoading(true);
    try {
      const params = new URLSearchParams({ kind, id: String(id) });
      const response = await fetch("/api/journey-overview/details?" + params, { cache: "no-store" });
      if (!response.ok) {
        setError(response.status === 403 ? "You do not have permission to view this journey." :
          response.status === 401 ? "Sign in again to view this journey." :
          response.status === 404 ? "This journey is no longer available. Refresh the list and try again." :
          "Could not load this journey. Please try again.");
        return;
      }
      setDetails(await response.json() as Details);
    } catch {
      setError("Could not load this journey. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return <article className={layout.card + " " + styles.journeyCard}>
    <h3>
      <button type="button" className={styles.cardToggle + (serviceOnly ? " flex w-full items-center !justify-start gap-2" : " flex w-full items-center justify-between gap-3")} aria-expanded={open} aria-controls={uid}
        onClick={() => {
          setOpen(!open);
          if (!open && !details && !loading) void load();
        }}>
        {serviceOnly ? <span className={styles.cardName}>{service}</span> : <span>
          <span className={styles.cardName + " block"}>{name}</span>
          <span className={styles.cardService + " mt-1 block"}>{service}</span>
        </span>}
        <svg viewBox="0 0 24 24" width={serviceOnly ? 16 : 20} height={serviceOnly ? 16 : 20} fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
    </h3>
    <div id={uid} hidden={!open}>
      {open && <div className={styles.cardBody} aria-busy={loading}>
        {loading && <p role="status">Loading journey…</p>}
        {error && <div><p role="alert">{error}</p>
          <button className={layout.button} type="button" onClick={() => void load()}>Try again</button>
        </div>}
        {details && <>
          <div className={layout.chips}>
            {details.enquiryHref && <Link className={layout.button} href={details.enquiryHref}>Open enquiry</Link>}
            {details.job && <Link className={layout.button} href={details.job.href}>Job {details.job.fileNumber}</Link>}
          </div>
          <JourneyTimeline name={name} service={service} stops={details.stops} note={details.note} />
        </>}
      </div>}
    </div>
  </article>;
}

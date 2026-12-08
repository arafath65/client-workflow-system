"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import styles from "./journey.module.css";
import { formatCallback } from "@/lib/follow-up-labels";

const milestoneDate = (day: string | null) => day ? formatCallback(day) : "Date not recorded";

type Icon = "enquiry" | "quote" | "booking" | "file" | "workflow" | "payment" | "staff" | "delivery" | "finish";
type Detail = { label: string; value: string };
export type JourneyStop = {
  icon: Icon;
  title: string;
  summary: string;
  milestone?: { label?: string; day: string | null };
  elapsed?: string;
  details: Detail[];
  tone?: "done" | "current" | "attention" | "waiting";
  steps?: { id: number; title: string; detail: string; subtasks: string[] }[];
  link?: { href: string; label: string };
};

const paths: Record<Icon, string> = {
  enquiry: "M21 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.8-2.7A7.5 7.5 0 1 1 21 11.5Z M10 10a2 2 0 1 1 3 1.7c-.8.4-1 .8-1 1.3 M12 15.5h.01",
  quote: "M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6",
  booking: "M5 5h14v15H5z M8 3v4 M16 3v4 M5 9h14 M9 14l2 2 4-4",
  file: "M3 7h7l2 2h9v10H3z M3 7V5h7l2 2h7v2",
  workflow: "M4 6h4v4H4z M16 14h4v4h-4z M8 8h5v8h3 M13 8h6 M19 6v4",
  payment: "M3 6h18v12H3z M3 10h18 M7 14h4 M16 14h1",
  staff: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M5 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2z",
  delivery: "M3 6h12v11H3z M15 10h4l2 3v4h-6 M8 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4z M18 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  finish: "M4 21V3 M4 4h14l-3 4 3 4H4 M9 16l3 3 5-5",
};

export default function JourneyTimeline({ name, service, stops, note }: { name: string; service: string; stops: JourneyStop[]; note?: string }) {
  const [active, setActive] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const uid = useId();
  const selected = active === null ? null : stops[active];
  const wraps = stops.length > 4;
  const tail = (8.5 - stops.length) * 200;
  const upperPath = wraps ? "M100 26H722C759 26 778 56 778 92" : "M100 26H" + ((stops.length - 0.5) * 200);

  useEffect(() => {
    if (active !== null && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [active]);

  return (
    <div className={styles.timeline}>
      {stops.length > 1 && <svg className={styles.track} viewBox="0 0 800 184" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={uid + "-out"} gradientUnits="userSpaceOnUse" x1="90" x2="780">
            <stop stopColor="#c78a11" /><stop offset=".32" stopColor="#81a632" />
            <stop offset=".67" stopColor="#2f9f60" /><stop offset="1" stopColor="#0d9684" />
          </linearGradient>
          <linearGradient id={uid + "-back"} gradientUnits="userSpaceOnUse" x1="780" x2="90">
            <stop stopColor="#0d9684" /><stop offset=".33" stopColor="#2189bc" />
            <stop offset=".66" stopColor="#5557bd" /><stop offset="1" stopColor="#863c99" />
          </linearGradient>
        </defs>
        <path d={upperPath} fill="none" stroke={"url(#" + uid + "-out)"} strokeWidth="6" vectorEffect="non-scaling-stroke" />
        {wraps && <path d={"M778 92C778 128 759 158 722 158H" + tail} fill="none" stroke={"url(#" + uid + "-back)"} strokeWidth="6" vectorEffect="non-scaling-stroke" />}
      </svg>}
      <ol className={styles.stops} data-wrap={wraps} data-single={stops.length <= 1} aria-label={"Journey stages for " + service}>
        {stops.map((stop, index) => (
          <li key={stop.icon} className={styles.stop}>
            <button type="button" className={styles.stopButton} aria-haspopup="dialog" onClick={(event) => {
              trigger.current = event.currentTarget;
              setActive(index);
            }}>
              <span className={styles.icon}>
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={paths[stop.icon]} />
                </svg>
              </span>
              <span className={styles.stopCopy}>
                <span className={styles.stopTitle}>{index + 1}. {stop.title}</span>
                <span className={styles.summary} data-tone={stop.tone ?? "waiting"}>{stop.summary}</span>
                {stop.milestone && <span className={styles.milestone}>{stop.milestone.label ? stop.milestone.label + ": " : ""}{stop.milestone.day ? <time dateTime={stop.milestone.day}>{milestoneDate(stop.milestone.day)}</time> : milestoneDate(null)}</span>}
                {stop.elapsed && <span className={styles.milestone}>{stop.elapsed}</span>}
              </span>
            </button>
          </li>
        ))}
      </ol>
      {note && <p className={styles.journeyNote}>{note}</p>}
      {selected && <dialog ref={dialog} className="app-action-dialog" aria-labelledby={uid + "-title"} onClose={() => {
        setActive(null);
        trigger.current?.focus();
      }}>
        <div className="app-action-surface max-h-[calc(100dvh-1.5rem)] overflow-hidden">
          <div className="app-action-heading">
            <div>
              <h2 id={uid + "-title"} className="text-lg font-semibold">{selected.title}</h2>
              <p className="mt-1 text-sm opacity-80">{name} · {service}</p>
            </div>
            <button className="app-action-close" type="button" aria-label="Close stage details" onClick={() => dialog.current?.close()}>×</button>
          </div>
          <div className={styles.dialogBody}>
            <dl className={styles.details}>
              {selected.milestone && <div><dt>{selected.milestone.label ?? "Date"}</dt><dd>{milestoneDate(selected.milestone.day)}</dd></div>}
              {selected.elapsed && <div><dt>Time from enquiry</dt><dd>{selected.elapsed}</dd></div>}
              {selected.details.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
            {!!selected.steps?.length && <>
              <h3 className={styles.stepsTitle}>Workflow steps</h3>
              <ol className={styles.workSteps}>
                {selected.steps.map((step) => <li key={step.id}>
                  <strong>{step.title}</strong><p>{step.detail}</p>
                  {step.subtasks.length > 0 && <ul>{step.subtasks.map((subtask, index) => <li key={index}>{subtask}</li>)}</ul>}
                </li>)}
              </ol>
            </>}
          </div>
          <div className="app-action-footer">
            {selected.link && <Link className="record-action record-action--primary" href={selected.link.href}>{selected.link.label}</Link>}
            <button className="record-action" type="button" onClick={() => dialog.current?.close()}>Done</button>
          </div>
        </div>
      </dialog>}
    </div>
  );
}

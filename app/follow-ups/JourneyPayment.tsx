"use client";

import { useEffect, useState } from "react";
import styles from "./follow-up.module.css";

type Summary = { totalAmount: string; totalPaid: string; outstanding: string };
type Result = { fileId: number; summary: Summary | null };

const currency = new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" });

export default function JourneyPayment({ fileId }: { fileId: number }) {
  const [result, setResult] = useState<Result | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/files/" + fileId + "/payments", { cache: "no-store", signal: controller.signal });
        const data = await response.json();
        if (!response.ok || !data?.success) throw new Error();
        if (!controller.signal.aborted) setResult({ fileId, summary: data.summary });
      } catch {
        if (!controller.signal.aborted) setResult({ fileId, summary: null });
      }
    }
    void load();
    return () => controller.abort();
  }, [fileId]);
  const current = result?.fileId === fileId ? result : null;
  return <section className={styles.convert} aria-label="Payment overview">
    <h3>Payment overview</h3>
    {!current ? <p role="status">Loading payment totals...</p> : current.summary ? <dl className={styles.journeySteps}>
      <div><dt>Total</dt><dd>{currency.format(Number(current.summary.totalAmount))}</dd></div>
      <div><dt>Paid</dt><dd>{currency.format(Number(current.summary.totalPaid))}</dd></div>
      <div><dt>Balance due</dt><dd>{currency.format(Number(current.summary.outstanding))}</dd></div>
    </dl> : <p>Payment totals could not be loaded. Open the linked job to check payments.</p>}
  </section>;
}

"use client";
import { useEffect, useState } from "react";
import styles from "./follow-up.module.css";

export type PickedClient = { id: number; name: string; phone: string | null; whatsapp: string | null; email: string | null };

type Result = { term: string; request: number; rows: PickedClient[]; error?: boolean };

export default function ClientLookup({ chosen, onChoose }: { chosen: PickedClient | null; onChoose: (value: PickedClient | null) => void }) {
  const [query, setQuery] = useState("");
  const [request, setRequest] = useState(0);
  const [composing, setComposing] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const term = query.trim();
  const current = result?.term === term && result.request === request ? result : null;
  const loading = Boolean(term && !composing && !current);
  useEffect(() => {
    if (chosen || composing || !term) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/follow-ups/client-options?" + new URLSearchParams({ q: term }), { signal: controller.signal });
        if (!response.ok) throw new Error();
        const data = await response.json() as { clients: PickedClient[] };
        if (!controller.signal.aborted) setResult({ term, request, rows: data.clients });
      } catch {
        if (!controller.signal.aborted) setResult({ term, request, rows: [], error: true });
      }
    }, 200);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [chosen, composing, request, term]);

  const notice = loading ? "Searching..." : current?.error ? "Could not load clients. Try again." :
    current && !current.rows.length ? "No active clients matched." : "";
  return <div className={styles.dispatch}>
    {chosen ? <div className={styles.chips}><strong>{chosen.name}</strong>
      <button type="button" className={styles.chip} onClick={() => onChoose(null)}>Change client</button></div> : <>
      <div className={styles.line}><label>Search existing clients<input type="search" value={query} maxLength={120}
        onChange={(event) => { setQuery(event.target.value); }}
        onCompositionStart={() => setComposing(true)} onCompositionEnd={(event) => {
          setComposing(false); setQuery(event.currentTarget.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault(); if (term && !loading) setRequest((value) => value + 1);
          }
        }} />
      </label><button type="button" className={styles.button} disabled={!term || loading || composing}
        onClick={() => setRequest((value) => value + 1)}>Find client</button></div>
      {notice && !composing && <p className={styles.muted} role="status">{notice}</p>}
      {!composing && !!current?.rows.length && <div className={styles.chips}>{current.rows.map((row) =>
        <button key={row.id} type="button" className={styles.chip} onClick={() => onChoose(row)}>
          {row.name}{(row.phone ?? row.whatsapp) ? " · " + (row.phone ?? row.whatsapp) : ""}
        </button>)}</div>}
    </>}
  </div>;
}


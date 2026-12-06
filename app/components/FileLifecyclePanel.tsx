"use client";

import { confirmAction } from "@/app/components/ActionDialogs";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function FileLifecyclePanel({ fileId, status, closed, delivered, canManage }: {
  fileId: number; status: string; closed: boolean; delivered: boolean; canManage: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (status === "CANCELLED") return null;
  const action = !closed && canManage ? status === "OPEN" ? "start" : delivered && status === "COMPLETED" ? "close" : null : null;
  async function update() {
    if (!action || busy) return;
    if (action === "close" && !(await confirmAction("Complete this delivered job file?", "Complete File", false))) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/files/" + fileId + "/lifecycle", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Could not update the job file.");
      router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update the job file."); }
    finally { setBusy(false); }
  }
  return <section className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/10 bg-white p-3">
    <div><h2 className="text-sm font-semibold">{closed ? "File complete" : status === "OPEN" ? "Waiting to start" : "File open"}</h2>
    <p className="text-xs text-black/70">{closed ? "Delivery and payment history are retained." : status === "OPEN" ? "For paid work, record a cleared advance before starting." : delivered ? "Complete the file once the balance is zero." : "Work progress and delivery are tracked separately."}</p>
    {error && <p className="mt-1 text-xs text-red-700" role="alert">{error}</p>}</div>
    {action && <button type="button" disabled={busy} onClick={update} className="record-action record-action--primary disabled:opacity-50">{busy ? "Saving…" : action === "start" ? "Start Work" : "Complete File"}</button>}
  </section>;
}

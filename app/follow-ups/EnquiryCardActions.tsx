"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./follow-up.module.css";

export default function EnquiryCardActions({ id, name, canDelete }: { id: number; name: string; canDelete: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function remove() {
    if (busy || !canDelete) return;
    setBusy(true); setError("");
    try {
      const result = await fetch("/api/follow-ups/" + id, { method: "DELETE" });
      const body = await result.json().catch(() => null);
      if (!result.ok || !body?.success) throw new Error(body?.message || "Could not delete this enquiry.");
      dialog.current?.close();
      router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not delete this enquiry."); }
    finally { setBusy(false); }
  }
  return <div className={styles.enquiryActions}>
    <Link className={styles.primary} href={"/follow-ups/" + id}>View enquiry</Link>
    {canDelete && <>
      <button type="button" className="record-action record-action--danger" onClick={() => { setError(""); dialog.current?.showModal(); }}>Delete enquiry</button>
      <dialog ref={dialog} className={styles.dialog} aria-label="Delete enquiry" onCancel={(event) => { if (busy) event.preventDefault(); }}>
        <h2>Delete enquiry?</h2>
        <p>This removes <strong>{name}</strong> from the active queue. The enquiry and its history will remain in Deleted enquiries.</p>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.enquiryActions}>
          <button type="button" className={styles.button} autoFocus disabled={busy} onClick={() => dialog.current?.close()}>Keep enquiry</button>
          <button type="button" className="record-action record-action--danger" disabled={busy} onClick={() => void remove()}>{busy ? "Deleting…" : "Confirm delete"}</button>
        </div>
      </dialog>
    </>}
  </div>;
}

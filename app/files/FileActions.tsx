"use client";

import RowActionIcon from "@/app/components/RowActionIcon";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type FileActionsProps = {
  fileId: number;
  fileNumber: string;
  clientName: string;
  title: string;
  canCancel: boolean;
};

export default function FileActions({ fileId, fileNumber, clientName, title, canCancel }: FileActionsProps) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const reasonInput = useRef<HTMLTextAreaElement>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (open && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [open]);

  const close = () => {
    if (!saving) setOpen(false);
  };

  const confirmCancel = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || blocked) return;
    if (!reason.trim()) {
      setError("Cancellation reason is required.");
      reasonInput.current?.focus();
      return;
    }

    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/files/${fileId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        if (response.status === 409 || response.status === 404) {
          setBlocked(true);
          router.refresh();
        }
        throw new Error(data.message || "Unable to cancel this file.");
      }
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to cancel this file.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="record-action-stack record-action-stack--file">
        <Link href={`/files/${fileId}`} className="record-action record-action--primary">
          <RowActionIcon kind="view" /> View
        </Link>
        {canCancel && !blocked && (
          <button type="button" className="record-action app-red-action" onClick={() => {
            setReason("");
            setError("");
            setOpen(true);
          }}>
            <RowActionIcon kind="cancel" /> Cancel
          </button>
        )}
      </div>

      {open && (
        <dialog ref={dialog} className="app-action-dialog" aria-label="Cancel client file"
          onCancel={(event) => { event.preventDefault(); close(); }}>
          <form onSubmit={confirmCancel} className="app-action-surface max-h-[calc(100dvh-1.5rem)] overflow-hidden">
            <div className="app-action-heading">
              <div>
                <h2 className="text-lg font-semibold">Cancel Client File</h2>
                <p className="mt-1 text-xs text-black/40">{clientName} · {fileNumber} · {title}</p>
              </div>
              <button type="button" onClick={close} disabled={saving}
                aria-label="Close cancellation" className="app-action-close">×</button>
            </div>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <label className="block text-xs font-medium text-black/60">
                Cancellation Reason
                <textarea ref={reasonInput} value={reason} onChange={(event) => setReason(event.target.value)}
                  required maxLength={1000} rows={3} disabled={saving || blocked}
                  placeholder="Why is this file being cancelled?"
                  className="mt-1.5 w-full rounded-lg border border-black/10 px-3 py-2.5 text-sm outline-none focus:border-[#f9a800]" />
              </label>
              <p className="text-xs text-black/50">
                The file stays in the Cancelled list. Its scheduled events and pending work will be cancelled.
              </p>
              {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">{error}</p>}
            </div>
            <div className="app-action-footer">
              <button type="button" onClick={close} disabled={saving} className="record-action">Keep File</button>
              <button type="submit" disabled={saving || blocked} className="record-action app-red-action">
                {saving ? "Cancelling..." : "Confirm Cancellation"}
              </button>
            </div>
          </form>
        </dialog>
      )}
    </>
  );
}

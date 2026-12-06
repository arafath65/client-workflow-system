"use client";

import { useEffect, useId, useRef, type FormEvent, type ReactNode } from "react";

type Props = {
  open: boolean;
  saving: boolean;
  title: string;
  submitLabel: string;
  error: string;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
};

export default function FileEntryDialog({ open, saving, title, submitLabel, error, onClose, onSubmit, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  if (!open) return null;
  return <dialog ref={dialog} className="app-action-dialog" aria-labelledby={titleId}
    onCancel={(event) => { event.preventDefault(); if (!saving) onClose(); }}>
    <form className="app-action-surface max-h-[calc(100dvh-1.5rem)]" onSubmit={onSubmit}>
      <header className="app-action-heading shrink-0">
        <h2 id={titleId}>{title}</h2>
        <button type="button" disabled={saving} aria-label={"Close " + title.toLowerCase()}
          className="app-action-close grid place-items-center" onClick={onClose}>×</button>
      </header>
      <div className="min-h-0 overflow-y-auto p-5">
        <fieldset disabled={saving} className="min-w-0">
          {children}
        </fieldset>
        {error && <p className="app-action-error mt-3" role="alert">{error}</p>}
      </div>
      <footer className="app-action-footer shrink-0">
        <button type="button" disabled={saving} className="record-action app-red-action" onClick={onClose}>Cancel</button>
        <button type="submit" disabled={saving} className="record-action app-edit-action">{saving ? "Saving..." : submitLabel}</button>
      </footer>
    </form>
  </dialog>;
}

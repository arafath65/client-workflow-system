"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";

const actionEvent = "workspace:action-dialog";
type RefundValues = { amount: string; reason: string };
type ActionRequest =
  | { kind: "notice"; title: string; detail: string; done: () => void }
  | { kind: "confirm"; message: string; label: string; danger: boolean; done: (confirmed: boolean) => void }
  | { kind: "refund"; maximum: number; done: (refund: RefundValues | null) => void };

export function confirmAction(message: string, label = "Confirm", danger = true): Promise<boolean> {
  return new Promise((done) => {
    const handled = !window.dispatchEvent(new CustomEvent<ActionRequest>(actionEvent, {
      cancelable: true, detail: { kind: "confirm", message, label, danger, done },
    }));
    if (!handled) done(false);
  });
}

export function requestRefund(maximum: number): Promise<RefundValues | null> {
  return new Promise((done) => {
    const handled = !window.dispatchEvent(new CustomEvent<ActionRequest>(actionEvent, {
      cancelable: true, detail: { kind: "refund", maximum, done },
    }));
    if (!handled) done(null);
  });
}

export function showActionNotice(title: string, detail: string): Promise<void> {
  return new Promise((done) => {
    const handled = !window.dispatchEvent(new CustomEvent<ActionRequest>(actionEvent, {
      cancelable: true, detail: { kind: "notice", title, detail, done },
    }));
    if (!handled) done();
  });
}

function dismiss(request: ActionRequest) {
  if (request.kind === "confirm") request.done(false);
  else if (request.kind === "refund") request.done(null);
  else request.done();
}

export default function ActionDialogs() {
  const dialog = useRef<HTMLDialogElement>(null);
  const active = useRef<ActionRequest | null>(null);
  const [request, setRequest] = useState<ActionRequest | null>(null);
  const [error, setError] = useState("");
  const titleId = useId();
  const detailId = useId();
  useEffect(() => {
    function receive(event: Event) {
      const { detail } = event as CustomEvent<ActionRequest>;
      event.preventDefault();
      if (active.current) { dismiss(detail); return; }
      active.current = detail;
      setError("");
      setRequest(detail);
    }
    window.addEventListener(actionEvent, receive);
    return () => {
      window.removeEventListener(actionEvent, receive);
      if (active.current) dismiss(active.current);
      active.current = null;
    };
  }, []);
  useEffect(() => {
    if (request && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [request]);

  function finish(refund?: RefundValues, confirmed = false) {
    const entry = active.current;
    if (!entry) return;
    active.current = null;
    dialog.current?.close();
    setRequest(null);
    if (entry.kind === "confirm") entry.done(confirmed);
    else if (entry.kind === "refund") entry.done(refund ?? null);
    else entry.done();
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!request) return;
    if (request.kind === "notice") { finish(); return; }
    if (request.kind === "confirm") {
      if ((event.nativeEvent as SubmitEvent).submitter?.getAttribute("data-confirm") === "yes") finish(undefined, true);
      return;
    }
    const data = new FormData(event.currentTarget);
    const amount = String(data.get("amount") ?? "").trim();
    const reason = String(data.get("reason") ?? "").trim();
    if (!/^\d+(?:\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
      setError("Enter a valid refund amount greater than zero."); return;
    }
    if (Number(amount) > request.maximum + 0.0001) {
      setError("Refund cannot exceed the available amount."); return;
    }
    if (!reason) { setError("A reason is required for the refund."); return; }
    finish({ amount, reason });
  }

  if (!request) return null;
  const refund = request.kind === "refund" ? request : null;
  const title = request.kind === "confirm" ? request.message.split("\n\n")[0] : request.kind === "notice" ? request.title : "Record a refund";
  const detail = request.kind === "confirm" ? request.message.split("\n\n").slice(1).join("\n\n") :
    request.kind === "notice" ? request.detail :
    "Maximum refundable: LKR " + request.maximum.toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return <dialog ref={dialog} className="app-action-dialog" aria-labelledby={titleId}
    aria-describedby={detail ? detailId : undefined} onCancel={(event) => { event.preventDefault(); finish(); }}>
    <form className="app-action-surface" onSubmit={save}>
      <header className="app-action-heading"><div><h2 id={titleId}>{title}</h2>
        {detail && <p id={detailId} className={request.kind === "confirm" ? "whitespace-pre-line" : undefined}>{detail}</p>}</div>
        {request.kind !== "notice" && <button type="button" className="app-action-close" aria-label="Close confirmation" onClick={() => finish()}>×</button>}
      </header>
      {refund && <div className="app-action-fields">
        <label>Refund amount (LKR)<input name="amount" required inputMode="decimal" defaultValue={refund.maximum.toFixed(2)} /></label>
        <label>Reason for refund<textarea name="reason" required rows={3} /></label>
        {error && <p role="alert" className="app-action-error">{error}</p>}
      </div>}
      <footer className="app-action-footer">
        {request.kind === "notice" ? <button type="submit" autoFocus className="record-action record-action--primary">OK</button> : <>
        <button type="button" autoFocus className="record-action" onClick={() => finish()}>{refund ? "Cancel refund" : "Go back"}</button>
        <button type="submit" data-confirm="yes" className={"record-action " + (request.kind === "confirm" && !request.danger ? "app-edit-action" : "app-red-action")}>
          {request.kind === "refund" ? "Confirm refund" : request.label}
        </button>
        </>}
      </footer>
    </form>
  </dialog>;
}

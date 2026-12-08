"use client";

import ChoiceButtons from "@/app/components/ChoiceButtons";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import ClientLookup, { type PickedClient } from "./ClientLookup";
import { dispatchMethods, editableStatuses, officeDay, sources, statuses } from "@/lib/follow-up-labels";
import styles from "./follow-up.module.css";

type Staff = { id: number; name: string }[];
type ServiceType = { id: number; name: string };
type Enquiry = { id: number; name: string; phone: string; whatsapp: string | null; email: string | null; service: string; source: keyof typeof sources; workflowTemplateId?: number | null };
type LinkedCustomer = { id: number; name: string; phone: string; whatsapp?: string | null };

async function send(url: string, method: string, body: object) {
  const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.success) throw new Error(data?.message || "Unable to save. Please try again.");
  return data as { success: true; id?: number };
}

function ContactFields({ initialPhone, initialWhatsApp }: { initialPhone: string; initialWhatsApp: string }) {
  const [phone, setPhone] = useState(initialPhone);
  const [whatsapp, setWhatsApp] = useState(initialWhatsApp);
  const [copyPhone, setCopyPhone] = useState(initialPhone === initialWhatsApp);
  return <div className={styles.contactFields}>
    <label>Phone number<input name="phone" type="tel" autoComplete="tel" required maxLength={32} value={phone}
      onChange={(event) => { const value = event.target.value; setPhone(value); if (copyPhone) setWhatsApp(value); }} /></label>
    <label>WhatsApp number<input name="whatsapp" type="tel" autoComplete="off" maxLength={32} value={whatsapp}
      onChange={(event) => { setCopyPhone(false); setWhatsApp(event.target.value); }} /></label>
  </div>;
}

export function EnquiryEditor({ initial, linkedCustomer, staff, serviceTypes, canAssign, canContact, canLinkClient = false, returnToQueue = false }: { returnToQueue?: boolean; initial?: Enquiry; linkedCustomer?: LinkedCustomer; canLinkClient?: boolean; staff: Staff; serviceTypes: ServiceType[]; canAssign: boolean; canContact: boolean }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [chosen, setChosen] = useState<PickedClient | null>(null);
  const [firstCallback, setFirstCallback] = useState("");
  const [serviceType, setServiceType] = useState(String(initial?.workflowTemplateId ?? ""));
  const [source, setSource] = useState<keyof typeof sources>(initial?.source ?? "PHONE");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!initial && !linkedCustomer && mode === "existing" && !chosen) { setError("Choose an existing client."); return; }
    setBusy(true); setError("");
    try {
      const result = await send(initial ? "/api/follow-ups/" + initial.id : "/api/follow-ups", initial ? "PATCH" : "POST",
        { ...Object.fromEntries(form), ...((linkedCustomer || (mode === "existing" && chosen)) ? { clientId: linkedCustomer?.id ?? chosen?.id } : {}), source, action: "edit" });
      dialog.current?.close();
      if (result.id && returnToQueue) { window.location.assign("/follow-ups"); return; }
      if (result.id) router.push("/follow-ups/" + result.id);
      router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save."); }
    finally { setBusy(false); }
  }

  return <>
    <button type="button" className={styles.primary} onClick={() => { setError(""); if (!initial) setFirstCallback(officeDay()); dialog.current?.showModal(); }}>{initial ? "Edit enquiry" : "+ New enquiry"}</button>
    <dialog ref={dialog} className={styles.dialog} aria-label={initial ? "Edit enquiry" : "New enquiry"}
      onCancel={(event) => { if (busy) event.preventDefault(); }}>
      <form onSubmit={save} className={styles.form}>
        <div className={styles.cardTop}>
          <h2>{initial ? "Edit enquiry" : "New enquiry"}</h2>
          <button type="button" aria-label="Close" className="record-action app-red-action" disabled={busy} onClick={() => dialog.current?.close()}>Close</button>
        </div>
        {!initial && !linkedCustomer && canLinkClient && <>
          <div className={styles.chips} aria-label="Client type">
            <button type="button" className={styles.chip} aria-pressed={mode === "new"} onClick={() => { setMode("new"); setChosen(null); }}>New client</button>
            <button type="button" className={styles.chip} aria-pressed={mode === "existing"} onClick={() => setMode("existing")}>Existing client</button>
          </div>
          {mode === "existing" && <ClientLookup chosen={chosen} onChoose={setChosen} />}
        </>}
        <label>Customer name<input key={"name-" + (chosen?.id ?? mode)} name="name" required maxLength={160}
          defaultValue={initial?.name ?? linkedCustomer?.name ?? chosen?.name} readOnly={!!linkedCustomer || !!chosen} /></label>
        <ContactFields key={initial?.id ?? linkedCustomer?.id ?? chosen?.id ?? mode}
          initialPhone={initial?.phone ?? linkedCustomer?.phone ?? chosen?.phone ?? chosen?.whatsapp ?? ""}
          initialWhatsApp={initial ? initial.whatsapp ?? "" : linkedCustomer ? linkedCustomer.whatsapp ?? "" : chosen?.whatsapp ?? ""} />
        <label>Email (optional)<input key={"email-" + (chosen?.id ?? mode)} name="email" type="email" maxLength={191}
          defaultValue={initial?.email ?? chosen?.email ?? ""} /></label>
        <label>Service Type<ChoiceButtons pickerLabel="Requested service type" searchable name="workflowTemplateId" value={serviceType}
          onChange={(event) => setServiceType(event.target.value)}>
          <option value="">Other / decide later</option>
          {initial?.workflowTemplateId && !serviceTypes.some((row) => row.id === initial.workflowTemplateId) &&
            <option value={initial.workflowTemplateId}>{initial.service} (inactive)</option>}
          {serviceTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </ChoiceButtons></label>
        <label>{serviceType ? "Service details (optional)" : "Requested service"}
          <input name="service" required={!serviceType} maxLength={160} defaultValue={initial?.service} />
        </label>
        <fieldset><legend>Where did the enquiry come from?</legend><div className={styles.chips}>
          {(Object.keys(sources) as Array<keyof typeof sources>).map((key) => <button type="button" className={styles.chip} key={key} aria-pressed={source === key} onClick={() => setSource(key)}>{sources[key]}</button>)}
        </div></fieldset>
        {!initial && canAssign && <label>Assign to<SelectStaff staff={staff} /></label>}
        {!initial && canContact && <><label>First callback<input name="callbackOn" type="date" value={firstCallback} onChange={(event) => setFirstCallback(event.target.value)} /></label><label>Opening note<textarea name="note" rows={2} maxLength={4000} /></label></>}
        {error && <p className={styles.error} role="alert">{error}</p>}
        <button type="submit" className={styles.primary} disabled={busy}>{busy ? "Saving…" : initial ? "Save changes" : "Add enquiry"}</button>
      </form>
    </dialog>
  </>;
}

function SelectStaff({ staff, assigned, disabled, onSelect }: { staff: Staff; assigned?: number | null; disabled?: boolean; onSelect?: (value: string) => void }) {
  return <ChoiceButtons pickerLabel="Assigned staff" searchable name="staffId" disabled={disabled}
    value={onSelect ? assigned ?? "" : undefined} defaultValue={onSelect ? undefined : assigned ?? ""}
    onChange={onSelect ? (event) => onSelect(event.target.value) : undefined}>
    <option value="">Unassigned</option>
    {assigned && !staff.some((row) => row.id === assigned) && <option value={assigned} disabled>Current assignee (inactive)</option>}
    {staff.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
  </ChoiceButtons>;
}

export function FollowUpControls({ id, status, callback, assigned, staff, canEdit, canAssign, canContact }: {
  id: number; status: keyof typeof statuses; callback: string | null; assigned: number | null; staff: Staff;
  canEdit: boolean; canAssign: boolean; canContact: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const closeStatusDialog = useRef<HTMLDialogElement>(null);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string } | null>(null);
  const [method, setMethod] = useState("Phone call");
  const [outcome, setOutcome] = useState("Reached");
  async function act(body: { action: string } & Record<string, unknown>, clear?: () => void) {
    if (busy) return;
    setBusy(true); setFeedback(null);
    try {
      await send("/api/follow-ups/" + id, "PATCH", body);
      clear?.(); router.refresh();
      setFeedback({ error: false, text: body.action === "assign" ? "Assignment saved." : "Saved to activity." });
    } catch (cause) { setFeedback({ error: true, text: cause instanceof Error ? cause.message : "Unable to save." }); }
    finally { setBusy(false); }
  }
  return <div className={styles.controls}>
    {feedback && <p role={feedback.error ? "alert" : "status"} className={feedback.error ? styles.error : styles.saved}>{feedback.text}</p>}
    {canEdit && status !== "CONVERTED" && <div>
      <h3>Change status</h3><div className={styles.chips}>
        {editableStatuses.map((next) => <button key={next} type="button" aria-pressed={status === next}
          className={next === "CLOSED" ? "record-action app-red-action" : styles.chip}
          disabled={busy || status === next}
          onClick={() => {
            if (next === "CLOSED") closeStatusDialog.current?.showModal();
            else void act({ action: "status", status: next });
          }}>{statuses[next]}</button>)}
      </div>
      <dialog ref={closeStatusDialog} className={styles.dialog} aria-label="Mark enquiry as Closed?">
        <h2>Mark enquiry as Closed?</h2>
        <p>This clears any scheduled callback. The enquiry and its history will not be deleted.</p>
        <div className={styles.enquiryActions}>
          <button type="button" className={styles.button} autoFocus onClick={() => closeStatusDialog.current?.close()}>Cancel</button>
          <button type="button" className="record-action app-red-action" disabled={busy || status === "CLOSED"}
            onClick={() => {
              if (busy || status === "CLOSED") return;
              closeStatusDialog.current?.close();
              void act({ action: "status", status: "CLOSED" });
            }}>Confirm close</button>
        </div>
      </dialog>
    </div>}
    {canAssign && status !== "CONVERTED" && <div className={styles.line}>
      <label>Enquiry owner<SelectStaff staff={staff} assigned={assigned} disabled={busy} onSelect={(staffId) => {
        if (staffId !== String(assigned ?? "")) void act({ action: "assign", staffId });
      }} /></label>
    </div>}
    {canContact && status !== "CLOSED" && status !== "REJECTED" && status !== "CONVERTED" && <form className={styles.line} onSubmit={(event) => {
      event.preventDefault(); void act({ action: "schedule", callbackOn: new FormData(event.currentTarget).get("callbackOn") });
    }}><label>Next callback<input type="date" name="callbackOn" key={callback ?? "unscheduled"} defaultValue={callback ?? ""} /></label>
      <button type="submit" className={styles.button} disabled={busy}>Save date</button>
      {callback && <button type="button" className={styles.button} disabled={busy} onClick={() => void act({ action: "schedule", callbackOn: null })}>Clear date</button>}
    </form>}
    {canContact && <div className={styles.contactBox}>
      <form className={styles.form} onSubmit={(event) => {
        event.preventDefault(); const target = event.currentTarget; const data = new FormData(target);
        void act({ action: "contact", method, outcome, note: data.get("note"), completeCallback: data.get("finish") === "on" }, () => target.reset());
      }}>
          <fieldset><legend>Contact method</legend><div className={styles.chips}>{["Phone call", "WhatsApp", "Email", "In person"].map((choice) =>
            <button key={choice} type="button" className={styles.chip} aria-pressed={method === choice} onClick={() => setMethod(choice)}>{choice}</button>)}</div></fieldset>
          <fieldset><legend>Outcome</legend><div className={styles.chips}>{["Reached", "No answer", "Message sent"].map((choice) =>
            <button key={choice} type="button" className={styles.chip} aria-pressed={outcome === choice} onClick={() => setOutcome(choice)}>{choice}</button>)}</div></fieldset>
        <label>Contact notes (optional)<textarea name="note" rows={3} maxLength={4000} /></label>
        {callback && <label className={styles.checkbox}><input name="finish" type="checkbox" /> Mark scheduled callback complete</label>}
        <button type="submit" className={styles.primary} disabled={busy}>Save contact</button>
      </form>
    </div>}
  </div>;
}

export function DispatchRecorder({ id, kind }: { id: number; kind: "quote" | "invoice" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string } | null>(null);
  const label = kind === "quote" ? "Quotation" : "Invoice";
  async function record(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setFeedback(null);
    try {
      await send("/api/follow-ups/" + id, "PATCH", { ...Object.fromEntries(new FormData(form)), action: kind });
      form.reset();
      router.refresh();
      setFeedback({ error: false, text: label + " recorded as sent." });
    } catch (error) {
      setFeedback({ error: true, text: error instanceof Error ? error.message : "Unable to save." });
    } finally { setBusy(false); }
  }
  return <details className={styles.dispatch}>
    <summary>Record {label.toLowerCase()} sent</summary>
    <form className={styles.form} onSubmit={record}>
      <p className={styles.muted}>Record a document that was already sent. This does not send anything.</p>
      <label>Date sent<input name="sentOn" type="date" defaultValue={officeDay()} max={officeDay()} required /></label>
      <label>Sent via<ChoiceButtons pickerLabel="Sent via" name="method" defaultValue="WhatsApp">
        {dispatchMethods.map((method) => <option key={method} value={method}>{method}</option>)}
      </ChoiceButtons></label>
      <label>Reference (optional)<input name="reference" maxLength={120} /></label>
      <button type="submit" className={kind === "quote" ? styles.primary : styles.button} disabled={busy}>{busy ? "Saving..." : "Save sent record"}</button>
      {feedback && <p role={feedback.error ? "alert" : "status"} className={feedback.error ? styles.error : styles.saved}>{feedback.text}</p>}
    </form>
  </details>;
}

export function TransferToClient({ id, matches, canCreateClient, linked }: {
  id: number; matches: Array<{ id: number; name: string; active: boolean }>; canCreateClient: boolean; linked: boolean;
}) {
  const router = useRouter();
  const active = matches.filter((row) => row.active);
  const [picked, setPicked] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const selected = active.length === 1 ? active[0].id : active.some((row) => row.id === picked) ? picked : null;
  async function transfer() {
    setBusy(true); setError("");
    try {
      await send("/api/follow-ups/" + id, "PATCH", { action: "transfer", clientId: selected });
      router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to transfer this enquiry."); }
    finally { setBusy(false); }
  }
  return <div className={styles.convert}>
    <p className={styles.eyebrow}>ACCEPTED ENQUIRY</p><h3>Transfer to Client</h3>
    <p>Save the client profile first. You can create the job file from Clients afterwards.</p>
    {active.length > 0 ? <>
      <p>{linked ? "Use the linked client profile." : "Confirm the existing client with this phone number."}</p>
      <div className={styles.chips}>{active.map((row) => <button key={row.id} type="button" className={styles.chip}
        aria-pressed={selected === row.id} onClick={() => setPicked(row.id)}>{row.name} (#{row.id})</button>)}</div>
    </> : matches.length ? <p>The matching client is inactive. Reactivate the profile before transferring.</p> :
      <p>{canCreateClient ? "No existing client matches. Transfer will save a new client profile." : "Ask someone with permission to create clients to transfer this enquiry."}</p>}
    {(selected !== null || (matches.length === 0 && canCreateClient && !linked)) &&
      <button className={styles.primary} type="button" onClick={() => void transfer()} disabled={busy}>{busy ? "Transferring..." : "Transfer to Client"}</button>}
    {error && <p className={styles.error} role="alert">{error}</p>}
  </div>;
}

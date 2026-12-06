"use client";

import { confirmAction, showActionNotice } from "@/app/components/ActionDialogs";
import ChoiceButtons from "@/app/components/ChoiceButtons";
import { deliveryMethods, deliveryStatus } from "@/lib/delivery-labels";
import { formatCallback, officeDay } from "@/lib/follow-up-labels";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";
import styles from "@/app/follow-ups/follow-up.module.css";

type Props = {
  fileId: number; status: string; ready: boolean; deliveredOn: string | null;
  method: string | null; handedBy: string | null; reference: string | null; recordedBy: string | null; canManage: boolean; staffNames: string[];
};

export default function DeliveryPanel({ fileId, status, ready, deliveredOn, method, handedBy, reference, recordedBy, canManage, staffNames }: Props) {
  const router = useRouter();
  const handoverId = useId();
  const staffListId = handoverId + "-suggestions";
  const [handoverName, setHandoverName] = useState("");
  const [staffOpen, setStaffOpen] = useState(false);
  const [activeStaff, setActiveStaff] = useState(-1);
  const staffQuery = handoverName.trim().toLocaleLowerCase();
  const matchingStaff = staffQuery
    ? staffNames.filter((name) => name.toLocaleLowerCase().includes(staffQuery)).slice(0, 8)
    : [];
  const showStaff = staffOpen && matchingStaff.length > 0;
  function selectStaff(name: string) {
    setHandoverName(name);
    setStaffOpen(false);
    setActiveStaff(-1);
  }
  const savingLock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string } | null>(null);
  const [selectedMethod, setSelectedMethod] = useState("COLLECTION");
  const label = deliveryStatus(status, ready, deliveredOn !== null);
  const canMarkReady = canManage && status === "COMPLETED" && !deliveredOn && !ready;
  async function save(action: "ready" | "deliver", form?: FormData) {
    if (savingLock.current) return;
    savingLock.current = true;
    setFeedback(null);
    setBusy(true);
    try {
      const fields = Object.fromEntries(form ?? []);
      let balanceConfirmation: string | undefined;
      while (true) {
        const response = await fetch("/api/files/" + fileId + "/delivery", {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...fields, action, balanceConfirmation }),
        });
        const body = await response.json().catch(() => null);
        if (action === "deliver" && body?.requiresBalanceConfirmation && typeof body.confirmationKey === "string") {
          const totals = body.totals;
          const money = (value: string) => new Intl.NumberFormat("en-LK", {
            style: "currency", currency: "LKR",
          }).format(Number(value));
          const changed = balanceConfirmation ? "The payment totals changed. Please review them again.\n\n" : "";
          const detail = totals
            ? "Total amount: " + money(totals.totalAmount) + "\nTotal paid: " + money(totals.totalPaid) + "\nOutstanding: " + money(totals.outstanding)
            : "This file still has an outstanding payment balance.";
          if (!(await confirmAction("Deliver this file with an outstanding balance?\n\n" + changed + detail, "Deliver", false))) return;
          balanceConfirmation = body.confirmationKey;
          continue;
        }
        if (!response.ok || !body?.success) throw new Error(body?.message || "Unable to save delivery.");
        setFeedback({ error: false, text: action === "ready" ? "Marked ready for delivery." : "Delivery recorded." });
        if (action === "deliver" && body.hasOutstanding) {
          await showActionNotice("Delivery recorded", "This file was delivered, but you can’t complete it until the outstanding balance is paid.");
        }
        router.refresh();
        break;
      }
    } catch (error) {
      setFeedback({ error: true, text: error instanceof Error ? error.message : "Unable to save delivery." });
    } finally {
      savingLock.current = false;
      setBusy(false);
    }
  }
  function deliver(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save("deliver", new FormData(event.currentTarget));
  }
  return <section className={styles.dispatch} aria-label="Service delivery">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <div className="min-w-0 flex-auto">
        <p className={styles.eyebrow}>SERVICE DELIVERY</p>
        <p><strong>{label}</strong></p>
      </div>
      {canMarkReady && <button type="button" className={styles.button + " ml-auto max-w-full"} disabled={busy}
        onClick={() => void save("ready")}>Mark ready for delivery</button>}
    </div>
    {feedback && <p role={feedback.error ? "alert" : "status"} className={feedback.error ? styles.error : styles.saved}>{feedback.text}</p>}
    {deliveredOn && <dl className={styles.journeySteps}>
      <div><dt>Delivered on</dt><dd>{formatCallback(deliveredOn)}</dd></div>
      {method && Object.hasOwn(deliveryMethods, method) && <div><dt>Method</dt><dd>{deliveryMethods[method as keyof typeof deliveryMethods]}</dd></div>}
      {handedBy && <div><dt>Handed over by</dt><dd>{handedBy}</dd></div>}
      {recordedBy && <div><dt>Recorded by</dt><dd>{recordedBy}</dd></div>}
      {reference && <div><dt>Reference</dt><dd>{reference}</dd></div>}
    </dl>}
    {!deliveredOn && status !== "COMPLETED" && status !== "CANCELLED" && <p className={styles.muted}>Complete the job before marking it ready.</p>}
    {canManage && status === "COMPLETED" && !deliveredOn && ready &&
      <details className={styles.dispatch + " mt-2"}>
        <summary>Confirm delivery</summary>
        <form className={styles.form} onSubmit={deliver}>
          <p className={styles.muted}>Confirm only after the service has reached the customer. This does not send anything.</p>
          <label>Delivery date<input type="date" name="deliveredOn" defaultValue={officeDay()} max={officeDay()} required /></label>
          <label>Delivery method<ChoiceButtons pickerLabel="Delivery method" name="method" value={selectedMethod}
            onChange={(event) => setSelectedMethod(event.target.value)}>
            {Object.entries(deliveryMethods).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </ChoiceButtons></label>
          <div className="relative">
            <label htmlFor={handoverId}>Handed over by</label>
            <input id={handoverId} name="handedBy" required maxLength={160} value={handoverName}
              placeholder="Type a staff name" autoComplete="off" role="combobox" aria-autocomplete="list"
              aria-expanded={showStaff} aria-controls={showStaff ? staffListId : undefined}
              aria-activedescendant={showStaff && activeStaff >= 0 ? staffListId + "-" + activeStaff : undefined}
              onFocus={() => setStaffOpen(true)} onBlur={() => { setStaffOpen(false); setActiveStaff(-1); }}
              onChange={(event) => { setHandoverName(event.target.value); setStaffOpen(true); setActiveStaff(-1); }}
              onKeyDown={(event) => {
                if (event.key === "Escape" && showStaff) {
                  event.preventDefault();
                  setStaffOpen(false);
                  setActiveStaff(-1);
                } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  if (!matchingStaff.length) return;
                  event.preventDefault();
                  setStaffOpen(true);
                  setActiveStaff((old) => event.key === "ArrowDown" ? (old + 1) % matchingStaff.length
                    : old <= 0 ? matchingStaff.length - 1 : old - 1);
                } else if (event.key === "Enter" && showStaff) {
                  event.preventDefault();
                  if (activeStaff >= 0) selectStaff(matchingStaff[activeStaff]);
                }
              }} />
            {showStaff && <ul id={staffListId} role="listbox" aria-label="Matching staff"
              className="absolute z-20 mt-1 max-h-52 w-full overflow-y-auto rounded-lg border border-black/15 bg-white shadow-lg">
              {matchingStaff.map((name, index) => <li key={name} id={staffListId + "-" + index} role="option"
                aria-selected={index === activeStaff}
                className={"cursor-pointer px-3 py-2.5 text-sm text-[#253b32] hover:bg-emerald-50 " + (index === activeStaff ? "bg-emerald-100" : "")}
                onPointerDown={(event) => event.preventDefault()} onClick={() => selectStaff(name)}>{name}</li>)}
            </ul>}
          </div>
          <label>{selectedMethod === "COURIER" ? "Courier tracking reference" : "Handover reference (optional)"}
            <input name="reference" required={selectedMethod === "COURIER"} maxLength={160} /></label>
          <button type="submit" className={styles.primary} disabled={busy}>{busy ? "Saving..." : "Mark delivered"}</button>
        </form>
      </details>}
  </section>;
}

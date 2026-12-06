"use client";

import Link from "next/link";
import { useState } from "react";
import { clientWhatsappUrl } from "@/lib/client-whatsapp";

const linkStyle = "inline-flex min-h-9 items-center rounded-lg border border-[#14543f]/25 bg-white px-3 text-xs font-semibold text-[#14543f] hover:bg-[#edf6f0]";
const greenStyle = "inline-flex min-h-9 items-center rounded-lg bg-[#14543f] px-3 text-xs font-semibold text-white hover:bg-[#0c3b2c] disabled:opacity-60";

export default function ReceiptActions({ paymentId, whatsapp, showView = true }: { paymentId: number; whatsapp: string | null; showView?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [manualOpen, setManualOpen] = useState(false);
  const url = "/api/payments/receipts/" + paymentId + "/download";
  const destination = clientWhatsappUrl(whatsapp);

  async function downloadAndOpen() {
    if (!destination || busy) return;
    setBusy(true);
    setManualOpen(false);
    setNote("");
    // Reserve a tab from the click so browsers don't block one opened after the PDF request.
    const chat = window.open("about:blank", "_blank");
    if (chat) chat.opener = null;
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok || !(response.headers.get("content-type") || "").startsWith("application/pdf")) throw new Error();
      const blobUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = "RCPT-" + String(paymentId).padStart(6, "0") + ".pdf";
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
      if (chat && !chat.closed) { chat.location.replace(destination); }
      else { setManualOpen(true); }
      setNote(chat && !chat.closed ? "Attach the downloaded PDF in WhatsApp and send it yourself." : "Download started. Open WhatsApp below, then attach the PDF.");
    } catch {
      chat?.close();
      setNote("Could not download the receipt. Try Download Receipt again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {showView && <Link href={"/payments/receipts/" + paymentId} target="_blank" rel="noopener" className={linkStyle}>View Receipt</Link>}
      <a href={url} download className={linkStyle}>Download Receipt</a>
      {destination ? <button type="button" className={greenStyle} disabled={busy} onClick={downloadAndOpen}>{busy ? "Preparing PDF..." : "Send WhatsApp"}</button>
        : <span className="text-xs text-black/55">No valid WhatsApp number saved</span>}
      {note && <p role="status" className="basis-full text-xs text-black/65">{note}{" "}{manualOpen && destination && <a href={destination} target="_blank" rel="noopener noreferrer" className="font-semibold underline">Open WhatsApp</a>}</p>}
    </div>
  );
}

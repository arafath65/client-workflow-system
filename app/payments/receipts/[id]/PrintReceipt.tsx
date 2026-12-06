"use client";

export default function PrintReceipt() {
  return <button type="button" onClick={() => window.print()} className="rounded-xl bg-[#14543f] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0c3b2c]">Print / Save PDF</button>;
}

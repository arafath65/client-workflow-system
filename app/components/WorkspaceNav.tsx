"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import LogoutButton from "../dashboard/LogoutButton";

const icons = {
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  chat: "M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-6 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M7 9h10 M7 13h6",
  people: "M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M17 15a4 4 0 0 1 4 4v2 M13 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z M16 4a3 3 0 0 1 0 6",
  folder: "M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  calendar: "M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16 M8 14h2 M14 14h2",
  layers: "m12 3 9 5-9 5-9-5z M3 12l9 5 9-5 M3 16l9 5 9-5",
  check: "M6 3h12v18H6z m3 9 2 2 4-4",
  money: "M3 6h18v12H3z M7 12h1 M16 12h1 M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0z",
  receipt: "M5 3l2 2 2-2 3 2 3-2 2 2 2-2v18l-2-2-2 2-3-2-3 2-2-2-2 2z M9 9h6 M9 13h6 M9 16h3",
  pulse: "M3 12h5l3-7 3 14 3-7h4",
  gear: "M9 5l1-2h4l1 2 2 1 2 0 2 3-1 2v2l1 2-2 3h-2l-2 1-1 2h-4l-1-2-2-1H5l-2-3 1-2v-2L3 9l2-3h2z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
};
const groupOrder = ["Workspace", "Operations", "Administration"] as const;
export type NavItem = { label: string; href: string; key: string; group: (typeof groupOrder)[number]; icon: keyof typeof icons };

export default function WorkspaceNav({ items, currentPage, companyName, logoVersion }: { items: NavItem[]; currentPage: string; companyName: string; logoVersion: string | null }) {
  const drawer = useRef<HTMLDialogElement>(null);
  const title = items.find((item) => item.key === currentPage)?.label ?? "Workspace";
  const initials = companyName === "A&I Global" ? "A&I" : companyName.split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join("").toUpperCase();
  const logo = logoVersion ? "/api/settings/company-profile?v=" + logoVersion : null;
  const menu = (mobile: boolean) => (
    <>
      <div className="workspace-brand">
        {logo
          ? <Image unoptimized src={logo} alt="" width={42} height={42} className="h-[42px] w-[42px] shrink-0 rounded-xl bg-white object-contain p-1" />
          : <span aria-hidden="true">{initials}</span>}
        <div className="min-w-0"><strong className="break-words">{companyName}</strong><small>Client workspace</small></div>
        {mobile && <button type="button" aria-label="Close menu" onClick={() => drawer.current?.close()} className="workspace-close">×</button>}
      </div>
      <nav aria-label="Main navigation" className="workspace-links">
        {groupOrder.filter((group) => items.some((item) => item.group === group)).map((group) => (
          <div key={group} className="workspace-group">
            <p>{group}</p>
            {items.filter((item) => item.group === group).map((item) => (
              <Link key={item.key} href={item.href} aria-current={item.key === currentPage ? "page" : undefined}
                onClick={mobile ? () => drawer.current?.close() : undefined}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[item.icon]} /></svg>
                <span>{item.label}</span>
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <div className="workspace-footer"><LogoutButton /></div>
    </>
  );
  return <div className="workspace-nav">
    <aside className="workspace-sidebar">{menu(false)}</aside>
    <div className="workspace-mobile">
      <button type="button" aria-label="Open navigation" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}>
        <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
      </button>
      <div className="flex min-w-0 items-center gap-2">
        {logo && <Image unoptimized src={logo} alt="" width={28} height={28} className="h-7 w-7 shrink-0 rounded bg-white object-contain p-0.5" />}
        <div className="min-w-0"><small className="truncate">{companyName}</small><strong>{title}</strong></div>
      </div>
    </div>
    <dialog ref={drawer} className="workspace-drawer" aria-label="Navigation menu"
      onClick={(event) => { if (event.target === event.currentTarget) { const bounds = event.currentTarget.getBoundingClientRect(); if (event.clientX > bounds.right) drawer.current?.close(); } }}>
      {menu(true)}
    </dialog>
  </div>;
}

"use client";

import { useEffect, useRef, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import styles from "./follow-up.module.css";

type Props = { filter: string; customerId: number; mine: boolean; search: string };

export default function EnquirySearch({ filter, customerId, mine, search }: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const composing = useRef(false);

  useEffect(() => {
    const onHistory = () => {
      if (timer.current !== null) clearTimeout(timer.current);
      if (input.current) input.current.value = new URLSearchParams(window.location.search).get("q") ?? "";
    };
    window.addEventListener("popstate", onHistory);
    return () => {
      window.removeEventListener("popstate", onHistory);
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, [filter, customerId, mine]);

  function cancelSearch() {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }

  function applySearch(value: string) {
    const q = value.trim();
    const params = new URLSearchParams({ filter });
    if (customerId > 0) params.set("customer", String(customerId));
    if (mine) params.set("mine", "1");
    if (q) params.set("q", q);
    router.replace("/follow-ups?" + params.toString(), { scroll: false });
  }

  function scheduleSearch(value: string) {
    cancelSearch();
    timer.current = setTimeout(() => {
      timer.current = null;
      applySearch(value);
    }, 220);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (composing.current || !input.current) return;
    cancelSearch();
    applySearch(input.current.value);
  }

  return <form action="/follow-ups" role="search" className={styles.search} onSubmit={submit}>
    <input type="hidden" name="filter" value={filter} />
    {customerId > 0 && <input type="hidden" name="customer" value={customerId} />}
    {mine && <input type="hidden" name="mine" value="1" />}
    <input ref={input} type="search" name="q" aria-label="Search enquiries"
      placeholder="Name, phone or service" defaultValue={search} maxLength={160}
      onCompositionStart={() => { composing.current = true; cancelSearch(); }}
      onCompositionEnd={(event) => { composing.current = false; scheduleSearch(event.currentTarget.value); }}
      onChange={(event) => { if (!composing.current) scheduleSearch(event.currentTarget.value); }} />
    <button type="submit" className={styles.button}>Search</button>
  </form>;
}

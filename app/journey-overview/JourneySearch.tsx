"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import layout from "@/app/follow-ups/follow-up.module.css";

export default function JourneySearch({ initialQuery }: { initialQuery: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [value, setValue] = useState(initialQuery);
  const timer = useRef<number | null>(null);
  const composing = useRef(false);

  const clearTimer = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const search = (raw: string) => {
    clearTimer();
    const next = raw.trim();
    const params = new URLSearchParams(window.location.search);
    if ((params.get("q") ?? "") === next) return;
    if (next) params.set("q", next);
    else params.delete("q");
    params.delete("page");
    const query = params.toString();
    router.replace(query ? pathname + "?" + query : pathname, { scroll: false });
  };

  const update = (next: string) => {
    setValue(next);
    clearTimer();
    if (!composing.current) timer.current = window.setTimeout(() => search(next), 300);
  };

  useEffect(() => {
    const restore = () => {
      clearTimer();
      setValue(new URLSearchParams(window.location.search).get("q") ?? "");
    };
    window.addEventListener("popstate", restore);
    return () => {
      clearTimer();
      window.removeEventListener("popstate", restore);
    };
  }, [clearTimer]);

  return (
    <form className={layout.search} role="search" onSubmit={(event) => {
      event.preventDefault();
      if (!composing.current) search(value);
    }}>
      <input name="q" type="search" aria-label="Search all customer journeys"
        placeholder="Customer, phone, service or job" value={value} maxLength={100}
        onChange={(event) => update(event.target.value)}
        onCompositionStart={() => { composing.current = true; clearTimer(); }}
        onCompositionEnd={(event) => { composing.current = false; update(event.currentTarget.value); }} />
      <button type="submit" className={layout.button}>Search</button>
    </form>
  );
}

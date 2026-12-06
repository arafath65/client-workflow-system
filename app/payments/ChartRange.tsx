"use client";

import { useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function ChartRange({ value }: { value: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [updating, startTransition] = useTransition();

  return (
    <label className="flex shrink-0 flex-col gap-1 text-xs font-semibold text-black/60">
      Chart period
      <select
        value={value}
        disabled={updating}
        aria-busy={updating}
        className="h-10 rounded-xl border border-black/15 bg-white px-3 text-sm text-black focus-visible:outline-2 focus-visible:outline-emerald-700 disabled:opacity-60"
        onChange={(event) => {
          const nextValue = event.currentTarget.value;
          const params = new URLSearchParams(searchParams.toString());
          params.set("chartRange", nextValue);
          startTransition(() => router.replace("/payments?" + params.toString(), { scroll: false }));
        }}
      >
        <option value="this-month">This month</option>
        <option value="last-month">Last month</option>
        <option value="3-months">Last 3 months</option>
        <option value="6-months">Last 6 months</option>
        <option value="1-year">Last 1 year</option>
        <option value="all">All</option>
      </select>
    </label>
  );
}

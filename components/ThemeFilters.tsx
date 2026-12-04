"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import type { Sentiment } from "@/lib/types";

const SENTIMENTS: Array<{ value: "" | Sentiment; label: string }> = [
  { value: "", label: "All moods" },
  { value: "good", label: "Good" },
  { value: "neutral", label: "Neutral" },
  { value: "hard", label: "Hard" },
  { value: "conflict", label: "Conflict" },
];

export function ThemeFilters({
  availableYears,
  currentFrom,
  currentTo,
  currentSentiment,
  turningPointsOnly,
}: {
  availableYears: number[];
  currentFrom?: number;
  currentTo?: number;
  currentSentiment?: Sentiment;
  turningPointsOnly: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const updateParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams.toString());
    if (!value) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  return (
    <div className="mb-8 flex flex-wrap items-center gap-4 text-[14px]">
      {availableYears.length > 0 ? (
        <div className="flex items-center gap-2">
          <span style={{ color: "var(--muted)" }}>Years</span>
          <select
            aria-label="From year"
            value={currentFrom ?? ""}
            onChange={(e) => updateParam("from", e.target.value || null)}
            className="px-2.5 py-1"
            style={{
              backgroundColor: "var(--paper-2)",
              color: "var(--ink)",
              borderRadius: "var(--radius)",
              boxShadow: "var(--shadow)",
            }}
          >
            <option value="">Any</option>
            {availableYears
              .slice()
              .reverse()
              .map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
          </select>
          <span style={{ color: "var(--muted)" }}>→</span>
          <select
            aria-label="To year"
            value={currentTo ?? ""}
            onChange={(e) => updateParam("to", e.target.value || null)}
            className="px-2.5 py-1"
            style={{
              backgroundColor: "var(--paper-2)",
              color: "var(--ink)",
              borderRadius: "var(--radius)",
              boxShadow: "var(--shadow)",
            }}
          >
            <option value="">Any</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <select
        aria-label="Filter by mood"
        value={currentSentiment ?? ""}
        onChange={(e) => updateParam("sentiment", e.target.value || null)}
        className="px-2.5 py-1"
        style={{
          backgroundColor: "var(--paper-2)",
          color: "var(--ink)",
          borderRadius: "var(--radius)",
          boxShadow: "var(--shadow)",
        }}
      >
        {SENTIMENTS.map((s) => (
          <option key={s.label} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>

      <button
        type="button"
        onClick={() => updateParam("tp", turningPointsOnly ? null : "1")}
        className="cursor-pointer px-3 py-1 transition-colors"
        style={{
          backgroundColor: turningPointsOnly
            ? "var(--accent)"
            : "var(--paper-2)",
          color: turningPointsOnly ? "var(--paper-2)" : "var(--ink)",
          borderRadius: "var(--radius)",
          boxShadow: "var(--shadow)",
        }}
      >
        Turning points only
      </button>
    </div>
  );
}

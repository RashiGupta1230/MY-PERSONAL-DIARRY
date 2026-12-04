"use client";

import { CloudRain, Flame, Minus, Sun } from "lucide-react";
import type { Sentiment } from "@/lib/types";

const OPTIONS: Array<{
  value: Sentiment;
  label: string;
  bgVar: string;
  Icon: typeof Sun;
}> = [
  { value: "good", label: "Good", bgVar: "var(--mood-good-bg)", Icon: Sun },
  { value: "neutral", label: "Neutral", bgVar: "var(--paper)", Icon: Minus },
  {
    value: "hard",
    label: "Hard",
    bgVar: "var(--mood-hard-bg)",
    Icon: CloudRain,
  },
  {
    value: "conflict",
    label: "Conflict",
    bgVar: "var(--mood-conflict-bg)",
    Icon: Flame,
  },
];

export function SentimentPicker({
  value,
  onChange,
  compact = false,
}: {
  value: Sentiment | null;
  onChange: (next: Sentiment | null) => void;
  compact?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label="Block mood"
      className={compact ? "grid grid-cols-2 gap-1" : "flex flex-wrap gap-2"}
    >
      {OPTIONS.map(({ value: opt, label, bgVar, Icon }) => {
        const selected = value === opt;
        return (
          <button
            key={opt}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(selected ? null : opt)}
            className="inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1 text-[13px] transition-opacity hover:opacity-90"
            style={{
              backgroundColor: selected ? bgVar : "transparent",
              color: "var(--ink)",
              borderRadius: "var(--radius)",
              border: selected
                ? "1px solid var(--accent)"
                : "1px solid var(--rule)",
            }}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

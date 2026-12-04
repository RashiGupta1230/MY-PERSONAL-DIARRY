"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { formatDateHeader } from "@/lib/utils";

function getIntensityVar(count: number): string {
  if (count <= 0) return "var(--heat-0)";
  if (count === 1) return "var(--heat-1)";
  if (count === 2) return "var(--heat-2)";
  if (count <= 4) return "var(--heat-3)";
  return "var(--heat-4)";
}

export function Heatmap({
  days,
}: {
  days: Array<{ date: string; count: number }>;
}) {
  const [hovered, setHovered] = useState<{ date: string; count: number } | null>(
    null
  );

  // Build week columns (7 rows per column, ~53 columns)
  const columns = useMemo(() => {
    if (days.length === 0) return [];
    const firstDt = new Date(`${days[0]!.date}T00:00:00Z`);
    const leadingEmpty = firstDt.getUTCDay();
    const padded: Array<{ date: string; count: number } | null> = [
      ...Array.from({ length: leadingEmpty }, () => null),
      ...days,
    ];

    const cols: Array<Array<{ date: string; count: number } | null>> = [];
    for (let i = 0; i < padded.length; i += 7) {
      cols.push(padded.slice(i, i + 7));
    }
    return cols;
  }, [days]);

  return (
    <div
      className="p-5"
      style={{
        backgroundColor: "var(--paper-2)",
        borderRadius: "var(--radius)",
        boxShadow: "var(--shadow)",
      }}
    >
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2
          className="m-0 text-[18px] font-normal"
          style={{ color: "var(--ink)" }}
        >
          Year at a glance
        </h2>
        <span
          className="tabular-nums min-h-[18px] text-[12px]"
          style={{ color: "var(--muted)" }}
        >
          {hovered
            ? `${formatDateHeader(hovered.date).fullDate} · ${hovered.count} ${
                hovered.count === 1 ? "block" : "blocks"
              }`
            : ""}
        </span>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-[3px]">
          {columns.map((col, colIdx) => (
            <div key={colIdx} className="flex flex-col gap-[3px]">
              {col.map((cell, rowIdx) => {
                if (!cell) {
                  return (
                    <span
                      key={`empty-${colIdx}-${rowIdx}`}
                      className="h-[12px] w-[12px]"
                    />
                  );
                }

                const label = `${formatDateHeader(cell.date).fullDate}: ${
                  cell.count
                } ${cell.count === 1 ? "block" : "blocks"}`;

                return (
                  <Link
                    key={cell.date}
                    href={`/journal/${cell.date}`}
                    title={label}
                    aria-label={label}
                    onMouseEnter={() => setHovered(cell)}
                    onFocus={() => setHovered(cell)}
                    onMouseLeave={() => setHovered(null)}
                    className="block h-[12px] w-[12px] rounded-[2px] transition-opacity hover:opacity-80"
                    style={{ backgroundColor: getIntensityVar(cell.count) }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

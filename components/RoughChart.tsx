"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import rough from "roughjs";
import type { GrowthPoint } from "@/lib/types";
import { PaperCard } from "@/components/PaperCard";
import { EmptyNote } from "@/components/EmptyNote";
import { formatDateHeader } from "@/lib/utils";

interface RoughChartProps {
  points: GrowthPoint[];
  selectedBlockId: string | null;
  onSelectPoint: (blockId: string) => void;
}

export function RoughChart({
  points,
  selectedBlockId,
  onSelectPoint,
}: RoughChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [schemeTick, setSchemeTick] = useState(0);

  const width = 620;
  const height = 270;
  const padLeft = 42;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 40;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const coords = useMemo(() => {
    return points.map((p, idx) => {
      const x =
        points.length === 1
          ? padLeft + innerW / 2
          : padLeft + (idx / (points.length - 1)) * innerW;
      const y = padTop + ((5 - p.value) / 4) * innerH;
      return { ...p, x, y };
    });
  }, [points, innerW, innerH]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => setSchemeTick((t) => t + 1);
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    if (coords.length === 0) return;

    const styles = getComputedStyle(document.documentElement);
    const accent = styles.getPropertyValue("--accent").trim() || "currentColor";
    const muted = styles.getPropertyValue("--muted").trim() || "currentColor";
    const paper2 = styles.getPropertyValue("--paper-2").trim() || "transparent";

    const rc = rough.svg(svg);

    // Horizontal guide lines for 1..5
    for (let lvl = 1; lvl <= 5; lvl++) {
      const y = padTop + ((5 - lvl) / 4) * innerH;
      svg.appendChild(
        rc.line(padLeft, y, width - padRight, y, {
          stroke: muted,
          strokeWidth: lvl === 1 ? 1.4 : 0.6,
          roughness: 1.3,
          strokeLineDash: lvl === 1 ? undefined : [4, 5],
        })
      );
    }

    // Y axis
    svg.appendChild(
      rc.line(padLeft, padTop - 4, padLeft, height - padBottom, {
        stroke: muted,
        strokeWidth: 1.4,
        roughness: 1.3,
      })
    );

    // Sketchy connecting line
    if (coords.length > 1) {
      svg.appendChild(
        rc.linearPath(
          coords.map((c) => [c.x, c.y]),
          {
            stroke: accent,
            strokeWidth: 2.4,
            roughness: 1.2,
          }
        )
      );
    }

    // Filled dots
    for (const c of coords) {
      const isSelected = c.blockId === selectedBlockId;
      svg.appendChild(
        rc.circle(c.x, c.y, isSelected ? 15 : 11, {
          fill: accent,
          fillStyle: "solid",
          stroke: isSelected ? paper2 : accent,
          strokeWidth: isSelected ? 2.5 : 1.5,
          roughness: 0.9,
        })
      );
    }
  }, [coords, selectedBlockId, innerH, schemeTick]);

  if (points.length === 0) {
    return (
      <EmptyNote line="No entries logged under this trait yet. Tag a paragraph with #Growth:Trait as you write." />
    );
  }

  const selectedPoint =
    points.find((p) => p.blockId === selectedBlockId) ??
    points[points.length - 1]!;

  return (
    <div className="grid grid-cols-[1fr_290px] items-start gap-8">
      <div
        className="relative p-5"
        style={{
          backgroundColor: "var(--paper-2)",
          borderRadius: "var(--radius)",
          boxShadow: "var(--shadow)",
        }}
      >
        <div className="relative">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${width} ${height}`}
            className="h-auto w-full overflow-visible"
            role="img"
            aria-label="Growth over time chart"
          />

          {/* Y-axis labels (1..5) */}
          {[1, 2, 3, 4, 5].map((lvl) => {
            const topPct = ((padTop + ((5 - lvl) / 4) * innerH) / height) * 100;
            return (
              <span
                key={lvl}
                className="tabular-nums pointer-events-none absolute left-2 -translate-y-1/2 text-[13px]"
                style={{ top: `${topPct}%`, color: "var(--muted)" }}
              >
                {lvl}
              </span>
            );
          })}

          {/* Accessible clickable hit targets over each sketchy dot */}
          {coords.map((c) => {
            const leftPct = (c.x / width) * 100;
            const topPct = (c.y / height) * 100;
            const dateLabel = formatDateHeader(c.entryDate).fullDate;
            return (
              <button
                key={c.blockId}
                type="button"
                onClick={() => onSelectPoint(c.blockId)}
                aria-label={`${dateLabel}, level ${c.value}`}
                title={`${dateLabel} · Level ${c.value}`}
                className="absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full bg-transparent"
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
              />
            );
          })}

          {/* First and latest X-axis date labels */}
          {coords.length > 0 ? (
            <div
              className="font-handwritten mt-1 flex justify-between px-8 text-[18px]"
              style={{ color: "var(--muted)" }}
            >
              <span>{formatDateHeader(coords[0]!.entryDate).fullDate}</span>
              {coords.length > 1 ? (
                <span>
                  {formatDateHeader(coords[coords.length - 1]!.entryDate).fullDate}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {/* Side paper slip for the selected dot */}
      <PaperCard id={selectedPoint.blockId}>
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <span
            className="font-handwritten text-[22px]"
            style={{ color: "var(--muted)" }}
          >
            {formatDateHeader(selectedPoint.entryDate).fullDate}
          </span>
          <span
            className="tabular-nums px-2 py-0.5 text-[12px]"
            style={{
              backgroundColor: "var(--accent-soft)",
              color: "var(--ink)",
              borderRadius: "var(--radius)",
            }}
          >
            Level {selectedPoint.value}/5
          </span>
        </div>

        <p
          className="m-0 text-[16px] leading-relaxed whitespace-pre-wrap"
          style={{ color: "var(--ink)" }}
        >
          {selectedPoint.text || "(No text on this block)"}
        </p>

        <div className="mt-4">
          <Link
            href={`/journal/${selectedPoint.entryDate}#${selectedPoint.blockId}`}
            className="text-[14px] underline underline-offset-4"
            style={{ color: "var(--accent)" }}
          >
            read the whole page →
          </Link>
        </div>
      </PaperCard>
    </div>
  );
}

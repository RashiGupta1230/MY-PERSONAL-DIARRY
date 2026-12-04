"use client";

import { useEffect, useRef } from "react";
import rough from "roughjs";

export function RoughSparkline({
  values,
  width = 240,
  height = 48,
  ariaLabel = "Trend sparkline",
}: {
  values: number[];
  width?: number;
  height?: number;
  ariaLabel?: string;
}) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    if (values.length === 0) return;

    const styles = getComputedStyle(document.documentElement);
    const accent = styles.getPropertyValue("--accent").trim() || "currentColor";
    const muted = styles.getPropertyValue("--muted").trim() || "currentColor";

    const rc = rough.svg(svg);
    const padX = 8;
    const padY = 8;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;

    const minV = Math.min(...values);
    const maxV = Math.max(...values);
    const span = maxV - minV || 1;

    const pts: Array<[number, number]> = values.map((v, idx) => {
      const x =
        values.length === 1
          ? width / 2
          : padX + (idx / (values.length - 1)) * innerW;
      const y = padY + innerH - ((v - minV) / span) * innerH;
      return [x, y];
    });

    // Subtle baseline
    svg.appendChild(
      rc.line(padX, height - padY + 2, width - padX, height - padY + 2, {
        stroke: muted,
        strokeWidth: 0.8,
        roughness: 1.4,
      })
    );

    if (pts.length > 1) {
      svg.appendChild(
        rc.linearPath(pts, {
          stroke: accent,
          strokeWidth: 2,
          roughness: 1.2,
        })
      );
    }

    const last = pts[pts.length - 1]!;
    svg.appendChild(
      rc.circle(last[0], last[1], 7, {
        fill: accent,
        fillStyle: "solid",
        stroke: accent,
        roughness: 0.8,
      })
    );
  }, [values, width, height]);

  return (
    <svg
      ref={svgRef}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ariaLabel}
      className="overflow-visible"
    />
  );
}

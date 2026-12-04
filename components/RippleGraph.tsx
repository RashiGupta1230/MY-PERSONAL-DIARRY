"use client";

import { useMemo } from "react";
import Link from "next/link";
import type { RippleGraphData } from "@/lib/types";
import { formatDateHeader } from "@/lib/utils";

interface RippleGraphProps {
  data: RippleGraphData;
  onRecenter: (blockId: string) => void;
  onDeleteLink?: (fromBlock: string, toBlock: string) => void;
}

export function RippleGraph({
  data,
  onRecenter,
  onDeleteLink,
}: RippleGraphProps) {
  const width = 760;
  const height = 420;
  const cx = width / 2;
  const cy = height / 2;

  const positions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    const byDepth = new Map<number, typeof data.nodes>();

    for (const node of data.nodes) {
      if (node.blockId === data.rootBlockId) {
        map.set(node.blockId, { x: cx, y: cy });
        continue;
      }
      const d = Math.max(1, Math.min(5, node.depth));
      const list = byDepth.get(d) ?? [];
      list.push(node);
      byDepth.set(d, list);
    }

    for (const [depth, list] of byDepth.entries()) {
      const rx = 140 + (depth - 1) * 52;
      const ry = 105 + (depth - 1) * 34;
      list.forEach((node, idx) => {
        const angle =
          (idx / list.length) * Math.PI * 2 - Math.PI / 2 + depth * 0.35;
        map.set(node.blockId, {
          x: cx + Math.cos(angle) * rx,
          y: cy + Math.sin(angle) * ry,
        });
      });
    }

    return map;
  }, [data, cx, cy]);

  const nodeMap = useMemo(
    () => new Map(data.nodes.map((n) => [n.blockId, n])),
    [data.nodes]
  );

  if (data.edges.length === 0) {
    return (
      <div
        className="p-6 text-[16px] italic"
        style={{
          backgroundColor: "var(--night-surface)",
          color: "var(--night-muted)",
          borderRadius: "var(--radius)",
          border: "1px solid var(--night-rule)",
        }}
      >
        No ripple links from this moment yet. Link another entry below to trace
        what it led to or what caused it.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div
        className="overflow-hidden p-4"
        style={{
          backgroundColor: "var(--night-surface)",
          borderRadius: "var(--radius)",
          border: "1px solid var(--night-rule)",
        }}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full"
          role="img"
          aria-label="Ripple graph of linked moments"
        >
          <defs>
            <marker
              id="ripple-arrow"
              markerWidth="8"
              markerHeight="8"
              refX="6"
              refY="3"
              orient="auto"
            >
              <path d="M0,0 L0,6 L6,3 z" fill="var(--night-muted)" />
            </marker>
          </defs>

          {/* Concentric depth rings */}
          {[1, 2].map((ring) => (
            <ellipse
              key={ring}
              cx={cx}
              cy={cy}
              rx={140 + (ring - 1) * 52}
              ry={105 + (ring - 1) * 34}
              fill="none"
              stroke="var(--night-rule)"
              strokeDasharray="3 6"
            />
          ))}

          {/* Edges */}
          {data.edges.map((edge) => {
            const from = positions.get(edge.fromBlock);
            const to = positions.get(edge.toBlock);
            if (!from || !to) return null;

            const dx = to.x - from.x;
            const dy = to.y - from.y;
            const dist = Math.hypot(dx, dy) || 1;
            const pad = 28;
            const x1 = from.x + (dx / dist) * pad;
            const y1 = from.y + (dy / dist) * pad;
            const x2 = to.x - (dx / dist) * pad;
            const y2 = to.y - (dy / dist) * pad;
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;

            return (
              <g key={`${edge.fromBlock}-${edge.toBlock}`}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="var(--night-muted)"
                  strokeWidth="1.4"
                  markerEnd="url(#ripple-arrow)"
                />
                <text
                  x={mx}
                  y={my - 6}
                  textAnchor="middle"
                  fontSize="11"
                  fill="var(--night-muted)"
                >
                  {edge.kind === "led_to" ? "led to" : "caused by"}
                </text>
              </g>
            );
          })}

          {/* Nodes */}
          {data.nodes.map((node) => {
            const pos = positions.get(node.blockId);
            if (!pos) return null;
            const isRoot = node.blockId === data.rootBlockId;
            const snippet =
              node.text.length > 26
                ? `${node.text.slice(0, 26)}…`
                : node.text || "(Moment)";
            const dateLabel = node.entryDate
              ? formatDateHeader(node.entryDate).fullDate
              : "";

            return (
              <g
                key={node.blockId}
                role="button"
                tabIndex={0}
                onClick={() => onRecenter(node.blockId)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onRecenter(node.blockId);
                  }
                }}
                className="cursor-pointer"
              >
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={isRoot ? 22 : 14}
                  fill={isRoot ? "var(--accent)" : "var(--night)"}
                  stroke={isRoot ? "var(--night-ink)" : "var(--accent)"}
                  strokeWidth={isRoot ? 2.5 : 1.8}
                />
                <text
                  x={pos.x}
                  y={pos.y + (isRoot ? 38 : 30)}
                  textAnchor="middle"
                  fontSize="12"
                  fill="var(--night-ink)"
                >
                  {dateLabel}
                </text>
                <text
                  x={pos.x}
                  y={pos.y + (isRoot ? 53 : 44)}
                  textAnchor="middle"
                  fontSize="11"
                  fill="var(--night-muted)"
                >
                  {snippet}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Accessible linked moments list */}
      <div className="grid grid-cols-2 gap-3">
        {data.edges.map((edge) => {
          const fromNode = nodeMap.get(edge.fromBlock);
          const toNode = nodeMap.get(edge.toBlock);
          if (!fromNode || !toNode) return null;
          const otherNode =
            edge.fromBlock === data.rootBlockId ? toNode : fromNode;

          return (
            <div
              key={`list-${edge.fromBlock}-${edge.toBlock}`}
              className="flex items-start justify-between gap-3 p-3.5"
              style={{
                backgroundColor: "var(--night-surface)",
                borderRadius: "var(--radius)",
                border: "1px solid var(--night-rule)",
              }}
            >
              <div className="min-w-0 flex-1">
                <div
                  className="text-[12px]"
                  style={{ color: "var(--night-muted)" }}
                >
                  {edge.kind === "led_to" ? "Led to" : "Caused by"} ·{" "}
                  <span className="font-handwritten text-[16px]">
                    {otherNode.entryDate
                      ? formatDateHeader(otherNode.entryDate).fullDate
                      : ""}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onRecenter(otherNode.blockId)}
                  className="mt-0.5 cursor-pointer text-left text-[15px] hover:underline"
                  style={{ color: "var(--night-ink)" }}
                >
                  {otherNode.text || "(Moment)"}
                </button>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1 text-[12px]">
                {otherNode.entryDate ? (
                  <Link
                    href={`/journal/${otherNode.entryDate}#${otherNode.blockId}`}
                    className="underline underline-offset-4"
                    style={{ color: "var(--night-muted)" }}
                  >
                    open
                  </Link>
                ) : null}
                {onDeleteLink ? (
                  <button
                    type="button"
                    onClick={() => onDeleteLink(edge.fromBlock, edge.toBlock)}
                    className="cursor-pointer opacity-60 hover:opacity-100"
                    style={{ color: "var(--night-muted)" }}
                  >
                    unlink
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

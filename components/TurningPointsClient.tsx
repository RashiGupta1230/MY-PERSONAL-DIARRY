"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Link2 } from "lucide-react";
import type {
  BlockLinkKind,
  RippleGraphData,
  SearchBlockResult,
  TurningPointItem,
} from "@/lib/types";
import {
  createBlockLinkAction,
  deleteBlockLinkAction,
  getBlockRippleAction,
  searchJournalAction,
} from "@/lib/actions";
import { RippleGraph } from "@/components/RippleGraph";
import { TapedPhoto } from "@/components/TapedPhoto";
import { PaperTag } from "@/components/PaperTag";
import { formatDateHeader } from "@/lib/utils";

export function TurningPointsClient({
  items,
  initialRipple,
}: {
  items: TurningPointItem[];
  initialRipple: RippleGraphData | null;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(
    items[0]?.blockId ?? null
  );
  const [ripple, setRipple] = useState<RippleGraphData | null>(initialRipple);
  const [loadingRipple, setLoadingRipple] = useState(false);

  const [addingLink, setAddingLink] = useState(false);
  const [linkKind, setLinkKind] = useState<BlockLinkKind>("led_to");
  const [linkQuery, setLinkQuery] = useState("");
  const [linkResults, setLinkResults] = useState<SearchBlockResult[]>([]);

  const loadRippleFor = async (blockId: string) => {
    setSelectedId(blockId);
    setLoadingRipple(true);
    try {
      const data = await getBlockRippleAction(blockId);
      setRipple(data);
    } finally {
      setLoadingRipple(false);
    }
  };

  useEffect(() => {
    if (!addingLink || !selectedId) return;
    const timer = setTimeout(() => {
      searchJournalAction(linkQuery)
        .then((res) =>
          setLinkResults(res.blocks.filter((b) => b.blockId !== selectedId))
        )
        .catch(() => {});
    }, 180);
    return () => clearTimeout(timer);
  }, [addingLink, linkQuery, selectedId]);

  if (items.length === 0) {
    return (
      <div
        className="mt-8 p-8"
        style={{
          backgroundColor: "var(--night-surface)",
          borderRadius: "var(--radius)",
          border: "1px solid var(--night-rule)",
        }}
      >
        <p className="m-0 text-[20px] italic" style={{ color: "var(--night-muted)" }}>
          No turning points marked yet. Rate any entry 8 or higher in Review or
          in the editor margin.
        </p>
        <div className="mt-4">
          <Link
            href="/review"
            className="text-[16px] underline underline-offset-4"
            style={{ color: "var(--night-ink)" }}
          >
            Review unrated pages →
          </Link>
        </div>
      </div>
    );
  }

  const selectedTurningPoint = items.find((i) => i.blockId === selectedId);
  const activeNode =
    ripple?.nodes.find((n) => n.blockId === selectedId) ?? null;

  const activeDate =
    selectedTurningPoint?.entryDate ?? activeNode?.entryDate ?? "";
  const activeText = selectedTurningPoint?.text ?? activeNode?.text ?? "";
  const activeImportance =
    selectedTurningPoint?.importance ?? activeNode?.importance ?? null;

  return (
    <div className="flex flex-col gap-12">
      {/* Horizontal scroll-snap timeline */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[54px] right-0 left-0 h-px"
          style={{ backgroundColor: "var(--night-rule)" }}
        />

        <div className="flex snap-x snap-mandatory gap-10 overflow-x-auto px-4 py-3">
          {items.map((item) => {
            const isSelected = item.blockId === selectedId;
            const dotSize =
              item.importance >= 10 ? 32 : item.importance === 9 ? 26 : 20;

            return (
              <button
                key={item.blockId}
                type="button"
                onClick={() => void loadRippleFor(item.blockId)}
                className="flex w-44 shrink-0 snap-center cursor-pointer flex-col items-center text-center"
              >
                <span
                  className="font-handwritten mb-3 text-[24px]"
                  style={{ color: "var(--night-muted)" }}
                >
                  {item.year}
                </span>

                <span
                  className="mb-3 flex items-center justify-center rounded-full transition-transform duration-200 ease-out hover:scale-110"
                  style={{
                    width: `${dotSize}px`,
                    height: `${dotSize}px`,
                    backgroundColor: "var(--accent)",
                    border: isSelected
                      ? "2px solid var(--night-ink)"
                      : "1px solid var(--night-rule)",
                    boxShadow: isSelected
                      ? "0 0 22px var(--night-glow)"
                      : "0 0 10px var(--night-glow)",
                  }}
                />

                <span
                  className="font-handwritten text-[18px]"
                  style={{
                    color: isSelected
                      ? "var(--night-ink)"
                      : "var(--night-muted)",
                  }}
                >
                  {formatDateHeader(item.entryDate).fullDate}
                </span>

                <span
                  className="mt-1 line-clamp-2 text-[14px] leading-snug"
                  style={{
                    color: isSelected
                      ? "var(--night-ink)"
                      : "var(--night-muted)",
                  }}
                >
                  {item.text || "(Photograph)"}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected turning point detail + RippleGraph */}
      {selectedId ? (
        <section
          className="flex flex-col gap-8 pt-6"
          style={{ borderTop: "1px solid var(--night-rule)" }}
        >
          <div className="flex items-start justify-between gap-8">
            <div className="max-w-2xl flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-3">
                {activeDate ? (
                  <span
                    className="font-handwritten text-[26px]"
                    style={{ color: "var(--night-muted)" }}
                  >
                    {formatDateHeader(activeDate).fullDate}
                  </span>
                ) : null}

                {activeImportance !== null ? (
                  <span
                    className="tabular-nums px-2.5 py-0.5 text-[13px]"
                    style={{
                      backgroundColor: "var(--night-surface)",
                      color: "var(--night-ink)",
                      borderRadius: "var(--radius)",
                      border: "1px solid var(--night-rule)",
                    }}
                  >
                    Importance {activeImportance}/10
                  </span>
                ) : null}

                {activeDate ? (
                  <Link
                    href={`/journal/${activeDate}#${selectedId}`}
                    className="text-[14px] underline underline-offset-4"
                    style={{ color: "var(--night-muted)" }}
                  >
                    open full page →
                  </Link>
                ) : null}
              </div>

              <p
                className="m-0 text-[22px] leading-relaxed whitespace-pre-wrap"
                style={{ color: "var(--night-ink)" }}
              >
                {activeText || "(Photographed moment)"}
              </p>

              {selectedTurningPoint &&
              selectedTurningPoint.tags.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {selectedTurningPoint.tags.map((tag) => (
                    <PaperTag key={tag.id} entity={tag} />
                  ))}
                </div>
              ) : null}
            </div>

            {selectedTurningPoint && selectedTurningPoint.media.length > 0 ? (
              <div className="shrink-0">
                <TapedPhoto
                  media={selectedTurningPoint.media[0]!}
                  className="w-56"
                />
              </div>
            ) : null}
          </div>

          <div>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="m-0 text-[24px] font-normal">Ripple</h2>
                <p
                  className="m-0 text-[14px]"
                  style={{ color: "var(--night-muted)" }}
                >
                  Click any node to recenter the ripple on that moment.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setAddingLink((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1.5 px-3.5 py-1.5 text-[14px]"
                style={{
                  backgroundColor: "var(--night-surface)",
                  color: "var(--night-ink)",
                  borderRadius: "var(--radius)",
                  border: "1px solid var(--night-rule)",
                }}
              >
                <Link2 className="h-4 w-4" />
                <span>Link another moment</span>
              </button>
            </div>

            {addingLink ? (
              <div
                className="mb-5 flex flex-col gap-3 p-4"
                style={{
                  backgroundColor: "var(--night-surface)",
                  borderRadius: "var(--radius)",
                  border: "1px solid var(--night-rule)",
                }}
              >
                <div className="flex items-center gap-3 text-[14px]">
                  <span style={{ color: "var(--night-muted)" }}>
                    This moment:
                  </span>
                  {(
                    [
                      ["led_to", "Led to"],
                      ["caused_by", "Caused by"],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setLinkKind(k)}
                      className="cursor-pointer px-2.5 py-1"
                      style={{
                        backgroundColor:
                          linkKind === k ? "var(--accent)" : "transparent",
                        color: "var(--night-ink)",
                        borderRadius: "var(--radius)",
                        border: "1px solid var(--night-rule)",
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={linkQuery}
                  onChange={(e) => setLinkQuery(e.target.value)}
                  placeholder="Search another entry moment to connect…"
                  className="px-3 py-2 text-[15px]"
                  style={{
                    backgroundColor: "var(--night)",
                    color: "var(--night-ink)",
                    borderRadius: "var(--radius)",
                    border: "1px solid var(--night-rule)",
                  }}
                />

                {linkResults.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2">
                    {linkResults.slice(0, 6).map((res) => (
                      <button
                        key={res.blockId}
                        type="button"
                        onClick={async () => {
                          await createBlockLinkAction({
                            fromBlock: selectedId,
                            toBlock: res.blockId,
                            kind: linkKind,
                          });
                          setAddingLink(false);
                          setLinkQuery("");
                          await loadRippleFor(selectedId);
                        }}
                        className="cursor-pointer p-2.5 text-left hover:opacity-85"
                        style={{
                          backgroundColor: "var(--night)",
                          borderRadius: "var(--radius)",
                          border: "1px solid var(--night-rule)",
                        }}
                      >
                        <div
                          className="font-handwritten text-[16px]"
                          style={{ color: "var(--night-muted)" }}
                        >
                          {formatDateHeader(res.entryDate).fullDate}
                        </div>
                        <div className="truncate text-[14px]">
                          {res.text || "(Moment)"}
                        </div>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            {loadingRipple ? (
              <div
                className="h-64 animate-pulse"
                style={{
                  backgroundColor: "var(--night-surface)",
                  borderRadius: "var(--radius)",
                }}
              />
            ) : ripple ? (
              <RippleGraph
                data={ripple}
                onRecenter={(id) => void loadRippleFor(id)}
                onDeleteLink={async (fromBlock, toBlock) => {
                  await deleteBlockLinkAction({ fromBlock, toBlock });
                  await loadRippleFor(selectedId);
                }}
              />
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}

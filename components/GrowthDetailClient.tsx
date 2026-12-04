"use client";

import { useState } from "react";
import Link from "next/link";
import type { GrowthTraitDetail } from "@/lib/types";
import { RoughChart } from "@/components/RoughChart";
import { PaperCard } from "@/components/PaperCard";
import { PaperTag } from "@/components/PaperTag";
import { formatDateHeader } from "@/lib/utils";

export function GrowthDetailClient({ detail }: { detail: GrowthTraitDetail }) {
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(() =>
    detail.points.length > 0
      ? detail.points[detail.points.length - 1]!.blockId
      : null
  );

  return (
    <div className="flex flex-col gap-10">
      <RoughChart
        points={detail.points}
        selectedBlockId={selectedBlockId}
        onSelectPoint={(id) => setSelectedBlockId(id)}
      />

      {detail.points.length > 0 ? (
        <section>
          <h2
            className="m-0 mb-5 text-[24px] font-normal"
            style={{ color: "var(--ink)" }}
          >
            Evidence over time ({detail.points.length})
          </h2>

          <div className="grid grid-cols-2 items-start gap-6">
            {detail.points.map((pt, idx) => {
              const otherTags = pt.tags.filter((t) => t.id !== detail.entity.id);
              return (
                <div key={pt.blockId} className={idx % 2 === 1 ? "mt-5" : ""}>
                  <PaperCard id={`ev-${pt.blockId}`}>
                    <div className="mb-2 flex items-baseline justify-between gap-2">
                      <span
                        className="font-handwritten text-[22px]"
                        style={{ color: "var(--muted)" }}
                      >
                        {formatDateHeader(pt.entryDate).fullDate}
                      </span>
                      <span
                        className="tabular-nums px-2 py-0.5 text-[12px]"
                        style={{
                          backgroundColor: "var(--accent-soft)",
                          color: "var(--ink)",
                          borderRadius: "var(--radius)",
                        }}
                      >
                        Level {pt.value}/5
                      </span>
                    </div>

                    <p
                      className="m-0 text-[16px] leading-relaxed whitespace-pre-wrap"
                      style={{ color: "var(--ink)" }}
                    >
                      {pt.text || "(Tagged moment)"}
                    </p>

                    {otherTags.length > 0 ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {otherTags.map((tag) => (
                          <PaperTag key={tag.id} entity={tag} />
                        ))}
                      </div>
                    ) : null}

                    <div className="mt-3">
                      <Link
                        href={`/journal/${pt.entryDate}#${pt.blockId}`}
                        className="text-[13px] underline underline-offset-4"
                        style={{ color: "var(--accent)" }}
                      >
                        read the whole page
                      </Link>
                    </div>
                  </PaperCard>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}

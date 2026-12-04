"use client";

import { useState } from "react";
import Link from "next/link";
import type { MediaItem, ThemeMoment } from "@/lib/types";
import { PaperCard } from "@/components/PaperCard";
import { PaperTag } from "@/components/PaperTag";
import { TapedPhoto } from "@/components/TapedPhoto";
import { Lightbox } from "@/components/Lightbox";
import { formatDateHeader } from "@/lib/utils";

export function MomentCard({
  moment,
  currentThemeId,
  staggerOffset = false,
}: {
  moment: ThemeMoment;
  currentThemeId?: string;
  staggerOffset?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [lightboxItems, setLightboxItems] = useState<MediaItem[] | null>(null);
  const { fullDate } = formatDateHeader(moment.entryDate);
  const otherTags = moment.tags.filter((t) => t.id !== currentThemeId);
  const isLong = moment.text.length > 190;

  return (
    <>
      <div className={staggerOffset ? "mt-6" : ""}>
        <PaperCard id={moment.blockId} straight={expanded}>
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <span
              className="font-handwritten text-[24px] leading-none"
              style={{ color: "var(--muted)" }}
            >
              {fullDate}
            </span>
            <Link
              href={`/journal/${moment.entryDate}#${moment.blockId}`}
              className="text-[13px] underline underline-offset-4 hover:opacity-80"
              style={{ color: "var(--accent)" }}
            >
              read the whole page
            </Link>
          </div>

          {moment.text ? (
            <div>
              <p
                className={`m-0 text-[17px] leading-relaxed whitespace-pre-wrap ${
                  expanded ? "" : "line-clamp-3"
                }`}
                style={{ color: "var(--ink)" }}
              >
                {moment.text}
              </p>
              {isLong ? (
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  className="mt-1 cursor-pointer text-[14px] underline underline-offset-4"
                  style={{ color: "var(--muted)" }}
                >
                  {expanded ? "show less" : "read more"}
                </button>
              ) : null}
            </div>
          ) : null}

          {moment.media.length > 0 ? (
            <div className="mt-4">
              <TapedPhoto
                media={moment.media[0]!}
                onClick={() => setLightboxItems(moment.media)}
                className="max-w-xs"
              />
            </div>
          ) : null}

          {otherTags.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {otherTags.map((tag) => (
                <PaperTag key={tag.id} entity={tag} />
              ))}
            </div>
          ) : null}
        </PaperCard>
      </div>

      {lightboxItems ? (
        <Lightbox
          items={lightboxItems}
          activeIndex={0}
          onChangeIndex={() => {}}
          onClose={() => setLightboxItems(null)}
        />
      ) : null}
    </>
  );
}

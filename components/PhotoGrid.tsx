"use client";

import { useState } from "react";
import Link from "next/link";
import type { MediaItem } from "@/lib/types";
import { TapedPhoto } from "@/components/TapedPhoto";
import { Lightbox } from "@/components/Lightbox";
import { EmptyNote } from "@/components/EmptyNote";
import { formatDateHeader } from "@/lib/utils";

interface PhotoGridProps {
  items: MediaItem[];
  emptyLine?: string;
}

export function PhotoGrid({
  items,
  emptyLine = "No photographs taped in here yet.",
}: PhotoGridProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  if (items.length === 0) {
    return <EmptyNote line={emptyLine} />;
  }

  return (
    <>
      <div className="columns-2 gap-6 lg:columns-3">
        {items.map((item, idx) => (
          <div key={item.id} className="mb-6 break-inside-avoid">
            <TapedPhoto
              media={item}
              onClick={() => setActiveIndex(idx)}
              className="w-full"
            />
            {item.entryDate ? (
              <div className="mt-1.5 px-1 text-[13px]">
                <Link
                  href={`/journal/${item.entryDate}#${item.block_id ?? ""}`}
                  className="font-handwritten text-[18px] no-underline hover:underline"
                  style={{ color: "var(--muted)" }}
                >
                  {formatDateHeader(item.entryDate).fullDate}
                </Link>
              </div>
            ) : null}
          </div>
        ))}
      </div>

      <Lightbox
        items={items}
        activeIndex={activeIndex}
        onChangeIndex={setActiveIndex}
        onClose={() => setActiveIndex(null)}
      />
    </>
  );
}

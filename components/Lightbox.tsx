"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { MediaItem } from "@/lib/types";
import { PaperTag } from "@/components/PaperTag";
import { formatDateHeader } from "@/lib/utils";

interface LightboxProps {
  items: MediaItem[];
  activeIndex: number | null;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
}

export function Lightbox({
  items,
  activeIndex,
  onChangeIndex,
  onClose,
}: LightboxProps) {
  const isOpen = activeIndex !== null && items[activeIndex] !== undefined;

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft" && items.length > 1) {
        onChangeIndex((activeIndex - 1 + items.length) % items.length);
      } else if (e.key === "ArrowRight" && items.length > 1) {
        onChangeIndex((activeIndex + 1) % items.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, activeIndex, items.length, onChangeIndex, onClose]);

  if (!isOpen || activeIndex === null) return null;

  const item = items[activeIndex]!;
  const dateLabel = item.entryDate
    ? formatDateHeader(item.entryDate).fullDate
    : item.taken_at
    ? new Date(item.taken_at).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Photo lightbox"
      className="fixed inset-0 z-50 flex items-center justify-center p-8"
      style={{
        backgroundColor: "rgba(27, 31, 59, 0.88)",
        color: "var(--night-ink)",
      }}
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close lightbox"
        className="absolute top-6 right-6 cursor-pointer p-2 opacity-80 hover:opacity-100"
        style={{ color: "var(--night-ink)" }}
      >
        <X className="h-6 w-6" />
      </button>

      {items.length > 1 ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onChangeIndex((activeIndex - 1 + items.length) % items.length);
          }}
          aria-label="Previous photo"
          className="absolute left-6 cursor-pointer p-3 opacity-80 hover:opacity-100"
          style={{ color: "var(--night-ink)" }}
        >
          <ChevronLeft className="h-7 w-7" />
        </button>
      ) : null}

      <div
        className="flex max-h-[88vh] max-w-4xl flex-col items-center gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        {item.signedUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.signedUrl}
            alt={item.alt || item.caption || "Journal photograph"}
            className="max-h-[70vh] max-w-full p-2"
            style={{
              backgroundColor: "var(--paper-2)",
              borderRadius: "var(--radius)",
              boxShadow: "var(--shadow-hover)",
            }}
          />
        ) : null}

        <div className="flex flex-col items-center gap-2 text-center">
          {item.caption ? (
            <p className="font-handwritten m-0 text-[26px]">{item.caption}</p>
          ) : null}

          <div className="flex flex-wrap items-center justify-center gap-3 text-[14px] opacity-85">
            {dateLabel ? <span>{dateLabel}</span> : null}
            {item.entryDate && item.block_id ? (
              <Link
                href={`/journal/${item.entryDate}#${item.block_id}`}
                onClick={onClose}
                className="underline underline-offset-4"
                style={{ color: "var(--night-ink)" }}
              >
                Read the whole page →
              </Link>
            ) : null}
          </div>

          {item.tags && item.tags.length > 0 ? (
            <div className="mt-1 flex flex-wrap justify-center gap-2">
              {item.tags.map((tag) => (
                <PaperTag key={tag.id} entity={tag} />
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {items.length > 1 ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onChangeIndex((activeIndex + 1) % items.length);
          }}
          aria-label="Next photo"
          className="absolute right-6 cursor-pointer p-3 opacity-80 hover:opacity-100"
          style={{ color: "var(--night-ink)" }}
        >
          <ChevronRight className="h-7 w-7" />
        </button>
      ) : null}
    </div>
  );
}

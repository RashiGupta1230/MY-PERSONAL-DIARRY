"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import type { ReviewBlockItem, Sentiment } from "@/lib/types";
import {
  updateBlockImportanceAction,
  updateBlockSentimentAction,
} from "@/lib/actions";
import { PaperCard } from "@/components/PaperCard";
import { PaperTag } from "@/components/PaperTag";
import { TapedPhoto } from "@/components/TapedPhoto";
import { ImportanceSlider } from "@/components/ImportanceSlider";
import { SentimentPicker } from "@/components/SentimentPicker";
import { EmptyNote } from "@/components/EmptyNote";
import { formatDateHeader, getTodayDateString } from "@/lib/utils";

export function ReviewDeck({
  initialItems,
}: {
  initialItems: ReviewBlockItem[];
}) {
  const [queue, setQueue] = useState<ReviewBlockItem[]>(initialItems);
  const [index, setIndex] = useState(0);
  const [importance, setImportance] = useState<number>(5);
  const [sentiment, setSentiment] = useState<Sentiment | null>(
    initialItems[0]?.sentiment ?? null
  );
  const [isPending, startTransition] = useTransition();

  const current = queue[index] ?? null;

  useEffect(() => {
    if (current) {
      setSentiment(current.sentiment);
      setImportance(5);
    }
  }, [current]);

  const handleSkip = useCallback(
    (delta: 1 | -1 = 1) => {
      if (queue.length <= 1) return;
      setIndex((i) => (i + delta + queue.length) % queue.length);
    },
    [queue.length]
  );

  const handleSave = useCallback(
    (ratingToSave: number) => {
      if (!current) return;
      const target = current;
      const chosenSentiment = sentiment;

      setQueue((prev) => prev.filter((item) => item.blockId !== target.blockId));
      setIndex((i) => (i >= queue.length - 1 ? 0 : i));

      startTransition(async () => {
        await updateBlockImportanceAction({
          entryDate: target.entryDate,
          blockId: target.blockId,
          importance: ratingToSave,
        });
        if (chosenSentiment !== target.sentiment) {
          await updateBlockSentimentAction({
            entryDate: target.entryDate,
            blockId: target.blockId,
            sentiment: chosenSentiment,
          });
        }
      });
    },
    [current, sentiment, queue.length]
  );

  useEffect(() => {
    if (!current) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (isEditable) return;

      if (e.key === "ArrowRight") {
        e.preventDefault();
        handleSkip(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleSkip(-1);
      } else if (/^[1-9]$/.test(e.key) && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleSave(Number(e.key));
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [current, handleSkip, handleSave]);

  if (!current) {
    return (
      <EmptyNote
        line="Every page has been looked over."
        action={
          <div className="flex items-center gap-5">
            <Link
              href="/turning-points"
              className="text-[16px] underline underline-offset-4"
              style={{ color: "var(--accent)" }}
            >
              Visit Turning Points →
            </Link>
            <Link
              href={`/journal/${getTodayDateString()}`}
              className="text-[16px] underline underline-offset-4"
              style={{ color: "var(--muted)" }}
            >
              Write today&apos;s page
            </Link>
          </div>
        }
      />
    );
  }

  return (
    <div className="mx-auto max-w-[680px]">
      <div className="mb-4 flex items-center justify-between text-[15px]">
        <span className="tabular-nums" style={{ color: "var(--muted)" }}>
          {queue.length} {queue.length === 1 ? "page" : "pages"} left to look
          at.
        </span>
        <span className="text-[13px]" style={{ color: "var(--muted)" }}>
          Keys: 1–9 rate · ← / → skip
        </span>
      </div>

      <PaperCard id={current.blockId} className="p-8">
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <span
            className="font-handwritten text-[28px]"
            style={{ color: "var(--muted)" }}
          >
            {formatDateHeader(current.entryDate).fullDate}
          </span>
          <Link
            href={`/journal/${current.entryDate}#${current.blockId}`}
            className="text-[14px] underline underline-offset-4"
            style={{ color: "var(--accent)" }}
          >
            open page
          </Link>
        </div>

        {current.text ? (
          <p
            className="m-0 text-[20px] leading-relaxed whitespace-pre-wrap"
            style={{ color: "var(--ink)" }}
          >
            {current.text}
          </p>
        ) : null}

        {current.media.length > 0 ? (
          <div className="mt-5">
            <TapedPhoto media={current.media[0]!} className="max-w-sm" />
          </div>
        ) : null}

        {current.tags.length > 0 ? (
          <div className="mt-5 flex flex-wrap gap-2">
            {current.tags.map((tag) => (
              <PaperTag key={tag.id} entity={tag} />
            ))}
          </div>
        ) : null}

        <div
          className="mt-8 flex flex-col gap-5 pt-6"
          style={{ borderTop: "1px solid var(--rule)" }}
        >
          <div>
            <div className="mb-2 text-[14px]" style={{ color: "var(--muted)" }}>
              How important was this moment?
            </div>
            <ImportanceSlider
              value={importance}
              onChange={(v) => setImportance(v ?? 5)}
            />
          </div>

          <div>
            <div className="mb-2 text-[14px]" style={{ color: "var(--muted)" }}>
              How did it feel?
            </div>
            <SentimentPicker value={sentiment} onChange={setSentiment} />
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => handleSkip(1)}
              disabled={queue.length <= 1}
              className="cursor-pointer px-4 py-2 text-[15px] disabled:opacity-40"
              style={{ color: "var(--muted)" }}
            >
              Skip
            </button>

            <button
              type="button"
              disabled={isPending}
              onClick={() => handleSave(importance)}
              className="cursor-pointer px-5 py-2 text-[16px] transition-opacity hover:opacity-90"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--paper-2)",
                borderRadius: "var(--radius)",
                boxShadow: "var(--shadow)",
              }}
            >
              Save &amp; next
            </button>
          </div>
        </div>
      </PaperCard>
    </div>
  );
}

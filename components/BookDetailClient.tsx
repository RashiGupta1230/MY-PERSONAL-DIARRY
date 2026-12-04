"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import type {
  BookChainStage,
  BlockRelation,
  BookDetail,
  BookMoment,
} from "@/lib/types";
import {
  createOrUpdateBookAction,
  searchOpenLibraryAction,
  updateBlockEntityLinkAction,
} from "@/lib/actions";
import { BookCover } from "@/components/BookCover";
import { PaperCard } from "@/components/PaperCard";
import { EmptyNote } from "@/components/EmptyNote";
import { formatDateHeader, getTodayDateString } from "@/lib/utils";

const STAGES: Array<{ stage: BookChainStage; label: string }> = [
  { stage: 1, label: "Quote" },
  { stage: 2, label: "Idea" },
  { stage: 3, label: "Action" },
  { stage: 4, label: "Outcome" },
];

const RELATION_LABELS: Record<BlockRelation, string> = {
  inspired: "Inspired by",
  applied: "Applied",
  contradicted: "Contradicted",
};

export function BookDetailClient({ detail }: { detail: BookDetail }) {
  const router = useRouter();
  const [author, setAuthor] = useState(detail.meta.author ?? "");
  const [readDate, setReadDate] = useState(detail.meta.read_date ?? "");
  const [editing, setEditing] = useState(false);
  const [moments, setMoments] = useState<BookMoment[]>(detail.moments);
  const [isPending, startTransition] = useTransition();

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      await createOrUpdateBookAction({
        entityId: detail.entity.id,
        title: detail.entity.name,
        author,
        read_date: readDate,
      });
      setEditing(false);
      router.refresh();
    });
  };

  const handleFetchCover = () => {
    startTransition(async () => {
      const hits = await searchOpenLibraryAction(
        `${detail.entity.name} ${author}`.trim()
      );
      const first = hits.find((h) => h.coverUrl) ?? hits[0];
      if (first) {
        await createOrUpdateBookAction({
          entityId: detail.entity.id,
          title: detail.entity.name,
          author: author || first.author,
          cover_url: first.coverUrl,
          open_library_key: first.openLibraryKey,
          read_date: readDate,
        });
        router.refresh();
      }
    });
  };

  const handleLinkChange = (
    blockId: string,
    entryDate: string,
    relation: BlockRelation | null,
    stage: BookChainStage
  ) => {
    setMoments((prev) =>
      prev.map((m) =>
        m.blockId === blockId ? { ...m, relation, stage } : m
      )
    );
    startTransition(async () => {
      await updateBlockEntityLinkAction({
        blockId,
        entityId: detail.entity.id,
        relation,
        stage,
        entryDate,
      });
    });
  };

  const momentsByStage = new Map<BookChainStage, BookMoment[]>();
  for (const s of STAGES) momentsByStage.set(s.stage, []);
  for (const m of moments) {
    momentsByStage.get(m.stage)?.push(m);
  }

  return (
    <div className="flex flex-col gap-10">
      {/* Book header */}
      <header className="flex items-start gap-8">
        <BookCover entity={detail.entity} meta={detail.meta} size="large" />

        <div className="flex-1 pt-2">
          <h1
            className="m-0 text-[38px] font-normal leading-tight"
            style={{ color: "var(--ink)" }}
          >
            {detail.entity.name}
          </h1>
          <p className="mt-1 mb-0 text-[18px]" style={{ color: "var(--muted)" }}>
            {detail.meta.author || "Author not set"}
            {detail.meta.read_date ? ` · read ${detail.meta.read_date}` : ""}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-4 text-[14px]">
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="cursor-pointer underline underline-offset-4"
              style={{ color: "var(--accent)" }}
            >
              {editing ? "Close edit" : "Edit book details"}
            </button>

            {!detail.meta.cover_url ? (
              <button
                type="button"
                onClick={handleFetchCover}
                disabled={isPending}
                className="inline-flex cursor-pointer items-center gap-1.5 underline underline-offset-4"
                style={{ color: "var(--muted)" }}
              >
                <Search className="h-3.5 w-3.5" />
                <span>Fetch cover from Open Library</span>
              </button>
            ) : null}
          </div>

          {editing ? (
            <form
              onSubmit={handleSaveDetails}
              className="mt-4 flex flex-wrap items-end gap-3 p-4"
              style={{
                backgroundColor: "var(--paper-2)",
                borderRadius: "var(--radius)",
                boxShadow: "var(--shadow)",
              }}
            >
              <label className="flex flex-col gap-1 text-[13px]">
                <span style={{ color: "var(--muted)" }}>Author</span>
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="px-3 py-1 text-[15px]"
                  style={{
                    backgroundColor: "var(--paper)",
                    color: "var(--ink)",
                    borderRadius: "var(--radius)",
                    border: "1px solid var(--rule)",
                  }}
                />
              </label>
              <label className="flex flex-col gap-1 text-[13px]">
                <span style={{ color: "var(--muted)" }}>Month read</span>
                <input
                  type="month"
                  value={readDate}
                  onChange={(e) => setReadDate(e.target.value)}
                  className="px-3 py-1 text-[15px]"
                  style={{
                    backgroundColor: "var(--paper)",
                    color: "var(--ink)",
                    borderRadius: "var(--radius)",
                    border: "1px solid var(--rule)",
                  }}
                />
              </label>
              <button
                type="submit"
                disabled={isPending}
                className="cursor-pointer px-4 py-1.5 text-[14px]"
                style={{
                  backgroundColor: "var(--accent)",
                  color: "var(--paper-2)",
                  borderRadius: "var(--radius)",
                }}
              >
                Save
              </button>
            </form>
          ) : null}
        </div>
      </header>

      {/* Influence chain: Quote → Idea → Action → Outcome */}
      <section>
        <h2
          className="m-0 mb-4 text-[24px] font-normal"
          style={{ color: "var(--ink)" }}
        >
          Influence chain
        </h2>

        {moments.length === 0 ? (
          <EmptyNote
            line="Nothing linked to this book yet. Tag a quote or note in your journal to trace its influence."
            action={
              <Link
                href={`/journal/${getTodayDateString()}`}
                className="text-[16px] underline underline-offset-4"
                style={{ color: "var(--accent)" }}
              >
                Write on today&apos;s page →
              </Link>
            }
          />
        ) : (
          <div className="flex items-stretch gap-2 overflow-x-auto pb-4">
            {STAGES.map(({ stage, label }, idx) => {
              const stageMoments = momentsByStage.get(stage) ?? [];
              const firstRelation =
                stageMoments.find((m) => m.relation)?.relation ?? null;

              return (
                <div key={stage} className="flex items-stretch gap-2">
                  <div className="flex w-60 shrink-0 flex-col gap-3">
                    <div
                      className="font-handwritten text-[24px]"
                      style={{ color: "var(--accent)" }}
                    >
                      {label}
                    </div>

                    {stageMoments.length === 0 ? (
                      <div
                        className="flex min-h-[110px] items-center justify-center p-4 text-center text-[14px] italic"
                        style={{
                          border: "1px dashed var(--rule)",
                          borderRadius: "var(--radius)",
                          color: "var(--muted)",
                        }}
                      >
                        No {label.toLowerCase()} yet
                      </div>
                    ) : (
                      stageMoments.map((m) => (
                        <Link
                          key={m.blockId}
                          href={`/journal/${m.entryDate}#${m.blockId}`}
                          className="no-underline"
                        >
                          <PaperCard id={m.blockId} className="p-4">
                            <div className="mb-1.5 flex items-baseline justify-between gap-2">
                              <span
                                className="font-handwritten text-[19px]"
                                style={{ color: "var(--muted)" }}
                              >
                                {formatDateHeader(m.entryDate).fullDate}
                              </span>
                              {m.relation ? (
                                <span
                                  className="px-1.5 py-0.5 text-[11px]"
                                  style={{
                                    backgroundColor: "var(--accent-soft)",
                                    color: "var(--ink)",
                                    borderRadius: "var(--radius)",
                                  }}
                                >
                                  {RELATION_LABELS[m.relation]}
                                </span>
                              ) : null}
                            </div>
                            <p
                              className={`m-0 line-clamp-4 text-[15px] leading-relaxed ${
                                m.isQuote ? "italic" : ""
                              }`}
                              style={{ color: "var(--ink)" }}
                            >
                              {m.text || "(Note)"}
                            </p>
                          </PaperCard>
                        </Link>
                      ))
                    )}
                  </div>

                  {idx < STAGES.length - 1 ? (
                    <div
                      className="flex shrink-0 flex-col items-center justify-center px-1 pt-8"
                      style={{ color: "var(--muted)" }}
                    >
                      {firstRelation ? (
                        <span className="font-handwritten mb-1 text-[16px]">
                          {RELATION_LABELS[firstRelation]}
                        </span>
                      ) : null}
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 40 16"
                        className="h-4 w-10"
                      >
                        <path
                          d="M2 8 Q 20 4 35 8"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                        />
                        <path
                          d="M31 4 L36 8 L31 12"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                        />
                      </svg>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* All linked blocks with manual stage & relation controls */}
      {moments.length > 0 ? (
        <section>
          <h2
            className="m-0 mb-4 text-[24px] font-normal"
            style={{ color: "var(--ink)" }}
          >
            Passages &amp; notes ({moments.length})
          </h2>
          <div className="flex flex-col gap-4">
            {moments.map((m) => (
              <PaperCard key={`all-${m.blockId}`} id={`all-${m.blockId}`}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                  <Link
                    href={`/journal/${m.entryDate}#${m.blockId}`}
                    className="font-handwritten text-[22px] no-underline hover:underline"
                    style={{ color: "var(--ink)" }}
                  >
                    {formatDateHeader(m.entryDate).fullDate}
                  </Link>

                  <div className="flex items-center gap-2 text-[13px]">
                    <select
                      aria-label="Chain stage"
                      value={m.stage}
                      onChange={(e) =>
                        handleLinkChange(
                          m.blockId,
                          m.entryDate,
                          m.relation,
                          Number(e.target.value) as BookChainStage
                        )
                      }
                      className="px-2 py-1"
                      style={{
                        backgroundColor: "var(--paper)",
                        color: "var(--ink)",
                        borderRadius: "var(--radius)",
                        border: "1px solid var(--rule)",
                      }}
                    >
                      {STAGES.map((s) => (
                        <option key={s.stage} value={s.stage}>
                          {s.label}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Influence relation"
                      value={m.relation ?? ""}
                      onChange={(e) =>
                        handleLinkChange(
                          m.blockId,
                          m.entryDate,
                          (e.target.value as BlockRelation) || null,
                          m.stage
                        )
                      }
                      className="px-2 py-1"
                      style={{
                        backgroundColor: "var(--paper)",
                        color: "var(--ink)",
                        borderRadius: "var(--radius)",
                        border: "1px solid var(--rule)",
                      }}
                    >
                      <option value="">No relation</option>
                      <option value="inspired">Inspired by</option>
                      <option value="applied">Applied</option>
                      <option value="contradicted">Contradicted</option>
                    </select>
                  </div>
                </div>

                <p
                  className={`m-0 text-[17px] leading-relaxed whitespace-pre-wrap ${
                    m.isQuote ? "border-l-2 pl-4 italic" : ""
                  }`}
                  style={{
                    color: "var(--ink)",
                    borderColor: m.isQuote ? "var(--accent)" : undefined,
                  }}
                >
                  {m.text}
                </p>
              </PaperCard>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

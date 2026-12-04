"use client";

import { useEffect, useState } from "react";
import { Link2, MoreHorizontal, Plus } from "lucide-react";
import type {
  BookChainStage,
  BlockLinkKind,
  BlockRelation,
  Entity,
  EntityType,
  SearchBlockResult,
  Sentiment,
} from "@/lib/types";
import { searchJournalAction } from "@/lib/actions";
import { PaperTag } from "@/components/PaperTag";
import { SentimentPicker } from "@/components/SentimentPicker";
import { ImportanceSlider } from "@/components/ImportanceSlider";
import { formatDateHeader } from "@/lib/utils";

export interface MarginBlockLayout {
  blockId: string;
  top: number;
  note: string;
}

const SENTIMENT_LABELS: Record<Sentiment, string> = {
  good: "Good",
  neutral: "Neutral",
  hard: "Hard",
  conflict: "Conflict",
};

const RELATION_OPTIONS: Array<{ value: BlockRelation; label: string }> = [
  { value: "inspired", label: "Inspired" },
  { value: "applied", label: "Applied" },
  { value: "contradicted", label: "Contradicted" },
];

const STAGE_OPTIONS: Array<{ value: BookChainStage; label: string }> = [
  { value: 1, label: "Quote" },
  { value: 2, label: "Idea" },
  { value: 3, label: "Action" },
  { value: 4, label: "Outcome" },
];

interface MarginColumnProps {
  blocks: MarginBlockLayout[];
  tagsByBlockId: Record<string, Entity[]>;
  sentimentsByBlockId: Record<string, Sentiment | null>;
  importanceByBlockId: Record<string, number | null>;
  traitValuesByKey: Record<string, number>;
  linkMetaByKey: Record<
    string,
    { relation: BlockRelation | null; stage: BookChainStage | null }
  >;
  allEntities: Entity[];
  activeBlockId: string | null;
  requestedBookTagBlockId: string | null;
  onClearRequestedBookTag: () => void;
  onRemoveTag: (blockId: string, entityId: string) => void;
  onQuickAddTag: (
    blockId: string,
    type: EntityType,
    nameOrId: { entityId?: string; name?: string }
  ) => void;
  onUpdateSentiment: (blockId: string, sentiment: Sentiment | null) => void;
  onUpdateImportance: (blockId: string, importance: number | null) => void;
  onUpdateTraitValue: (blockId: string, entityId: string, value: number) => void;
  onLinkBlocks: (
    sourceBlockId: string,
    targetBlockId: string,
    kind: BlockLinkKind
  ) => void;
  onUpdateBookLink: (
    blockId: string,
    entityId: string,
    relation: BlockRelation | null,
    stage: BookChainStage | null
  ) => void;
  onSaveNote: (blockId: string, note: string) => void;
  onRequestDeleteBlock: (blockId: string) => void;
}

export function MarginColumn({
  blocks,
  tagsByBlockId,
  sentimentsByBlockId,
  importanceByBlockId,
  traitValuesByKey,
  linkMetaByKey,
  allEntities,
  activeBlockId,
  requestedBookTagBlockId,
  onClearRequestedBookTag,
  onRemoveTag,
  onQuickAddTag,
  onUpdateSentiment,
  onUpdateImportance,
  onUpdateTraitValue,
  onLinkBlocks,
  onUpdateBookLink,
  onSaveNote,
  onRequestDeleteBlock,
}: MarginColumnProps) {
  const [openMenuBlockId, setOpenMenuBlockId] = useState<string | null>(null);
  const [editingNoteBlockId, setEditingNoteBlockId] = useState<string | null>(
    null
  );
  const [noteDraft, setNoteDraft] = useState("");
  const [tagInputBlockId, setTagInputBlockId] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState("");
  const [tagKind, setTagKind] = useState<EntityType>("theme");

  const [linkingBlockId, setLinkingBlockId] = useState<string | null>(null);
  const [linkKind, setLinkKind] = useState<BlockLinkKind>("led_to");
  const [linkQuery, setLinkQuery] = useState("");
  const [linkResults, setLinkResults] = useState<SearchBlockResult[]>([]);

  useEffect(() => {
    if (requestedBookTagBlockId) {
      setTagInputBlockId(requestedBookTagBlockId);
      setTagKind("book");
      setTagInput("");
      onClearRequestedBookTag();
    }
  }, [requestedBookTagBlockId, onClearRequestedBookTag]);

  useEffect(() => {
    if (!linkingBlockId) return;
    const timer = setTimeout(() => {
      searchJournalAction(linkQuery)
        .then((res) =>
          setLinkResults(
            res.blocks.filter((b) => b.blockId !== linkingBlockId)
          )
        )
        .catch(() => {});
    }, 180);
    return () => clearTimeout(timer);
  }, [linkingBlockId, linkQuery]);

  // Prevent overlapping margin rows if consecutive paragraphs are very short
  const positionedBlocks: Array<MarginBlockLayout & { adjustedTop: number }> =
    [];
  let minNextTop = 0;
  for (const b of blocks) {
    const adjustedTop = Math.max(b.top, minNextTop);
    positionedBlocks.push({ ...b, adjustedTop });
    const tags = tagsByBlockId[b.blockId] ?? [];
    const hasBooks = tags.some((t) => t.type === "book");
    const hasTraits = tags.some((t) => t.type === "trait");
    const hasSentiment = Boolean(sentimentsByBlockId[b.blockId]);
    const hasImportance = importanceByBlockId[b.blockId] !== undefined && importanceByBlockId[b.blockId] !== null;
    const hasNote = Boolean(b.note);
    const estHeight =
      tags.length > 0 || hasNote || hasSentiment || hasImportance
        ? 44 + (hasBooks ? 26 : 0) + (hasTraits ? 26 : 0)
        : 28;
    minNextTop = adjustedTop + estHeight;
  }

  const bookEntities = allEntities.filter((e) => e.type === "book");

  return (
    <aside
      aria-label="Margin notes and tags"
      className="relative w-[220px] shrink-0"
    >
      {positionedBlocks.map((b) => {
        const tags = tagsByBlockId[b.blockId] ?? [];
        const sentiment = sentimentsByBlockId[b.blockId] ?? null;
        const importance = importanceByBlockId[b.blockId] ?? null;
        const isActive =
          activeBlockId === b.blockId ||
          openMenuBlockId === b.blockId ||
          editingNoteBlockId === b.blockId ||
          tagInputBlockId === b.blockId ||
          linkingBlockId === b.blockId;

        return (
          <div
            key={b.blockId}
            className="group absolute right-0 left-0 flex flex-col gap-1.5 transition-[top] duration-150 ease-out"
            style={{ top: `${b.adjustedTop}px` }}
          >
            <div className="flex flex-wrap items-start justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {tags.map((entity) => (
                  <PaperTag
                    key={entity.id}
                    entity={entity}
                    prefix={entity.type === "trait" ? "#Growth:" : undefined}
                    onRemove={(entityId) => onRemoveTag(b.blockId, entityId)}
                  />
                ))}
                {sentiment ? (
                  <span
                    className="px-2 py-0.5 text-[11px]"
                    style={{
                      backgroundColor: "var(--paper-2)",
                      color: "var(--muted)",
                      borderRadius: "var(--radius)",
                      border: "1px solid var(--rule)",
                    }}
                  >
                    {SENTIMENT_LABELS[sentiment]}
                  </span>
                ) : null}
                {importance !== null ? (
                  <span
                    className="tabular-nums px-2 py-0.5 text-[11px]"
                    style={{
                      backgroundColor:
                        importance >= 8
                          ? "var(--accent-soft)"
                          : "var(--paper-2)",
                      color: importance >= 8 ? "var(--accent)" : "var(--muted)",
                      borderRadius: "var(--radius)",
                      border: "1px solid var(--rule)",
                    }}
                  >
                    {importance}/10
                  </span>
                ) : null}
              </div>

              <div className="relative ml-auto">
                <button
                  type="button"
                  aria-label="Block options"
                  onClick={() =>
                    setOpenMenuBlockId(
                      openMenuBlockId === b.blockId ? null : b.blockId
                    )
                  }
                  className={`cursor-pointer p-1 transition-opacity ${
                    isActive
                      ? "opacity-100"
                      : "opacity-0 group-hover:opacity-80 focus:opacity-100"
                  }`}
                  style={{ color: "var(--muted)" }}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>

                {openMenuBlockId === b.blockId ? (
                  <div
                    className="absolute top-full right-0 z-30 mt-1 w-56 p-2.5"
                    style={{
                      backgroundColor: "var(--paper-2)",
                      borderRadius: "var(--radius)",
                      boxShadow: "var(--shadow-hover)",
                      border: "1px solid var(--rule)",
                    }}
                  >
                    <div className="mb-2">
                      <div
                        className="mb-1 px-1 text-[11px] uppercase"
                        style={{ color: "var(--muted)" }}
                      >
                        Mood
                      </div>
                      <SentimentPicker
                        compact
                        value={sentiment}
                        onChange={(next) => {
                          onUpdateSentiment(b.blockId, next);
                        }}
                      />
                    </div>

                    <div className="mb-2">
                      <div
                        className="mb-1 px-1 text-[11px] uppercase"
                        style={{ color: "var(--muted)" }}
                      >
                        Importance
                      </div>
                      <ImportanceSlider
                        compact
                        value={importance}
                        onChange={(next) => {
                          onUpdateImportance(b.blockId, next);
                        }}
                      />
                    </div>

                    <div
                      className="my-1.5"
                      style={{ borderTop: "1px solid var(--rule)" }}
                    />

                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuBlockId(null);
                        setTagInputBlockId(b.blockId);
                        setTagKind("theme");
                        setTagInput("");
                      }}
                      className="flex w-full cursor-pointer items-center gap-1.5 px-2 py-1.5 text-left text-[14px] hover:opacity-80"
                      style={{ color: "var(--ink)" }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add tag / book / growth</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuBlockId(null);
                        setLinkingBlockId(b.blockId);
                        setLinkQuery("");
                      }}
                      className="flex w-full cursor-pointer items-center gap-1.5 px-2 py-1.5 text-left text-[14px] hover:opacity-80"
                      style={{ color: "var(--ink)" }}
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      <span>Link to another entry</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuBlockId(null);
                        setEditingNoteBlockId(b.blockId);
                        setNoteDraft(b.note);
                      }}
                      className="flex w-full cursor-pointer items-center px-2 py-1.5 text-left text-[14px] hover:opacity-80"
                      style={{ color: "var(--ink)" }}
                    >
                      {b.note ? "Edit margin note" : "Add margin note"}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuBlockId(null);
                        onRequestDeleteBlock(b.blockId);
                      }}
                      className="flex w-full cursor-pointer items-center px-2 py-1.5 text-left text-[14px] hover:opacity-80"
                      style={{ color: "var(--danger)" }}
                    >
                      Tear out
                    </button>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Growth trait 1-5 intensity buttons */}
            {tags
              .filter((e) => e.type === "trait")
              .map((trait) => {
                const currentVal =
                  traitValuesByKey[`${b.blockId}:${trait.id}`] ?? 3;
                return (
                  <div
                    key={`trait-${trait.id}`}
                    className="flex items-center gap-1 text-[11px]"
                  >
                    <span style={{ color: "var(--muted)" }}>Level:</span>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() =>
                          onUpdateTraitValue(b.blockId, trait.id, n)
                        }
                        className="tabular-nums h-5 w-5 cursor-pointer text-[11px]"
                        style={{
                          backgroundColor:
                            currentVal === n
                              ? "var(--accent)"
                              : "var(--paper-2)",
                          color:
                            currentVal === n
                              ? "var(--paper-2)"
                              : "var(--muted)",
                          borderRadius: "var(--radius)",
                          border: "1px solid var(--rule)",
                        }}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                );
              })}

            {/* Book influence link controls */}
            {tags
              .filter((e) => e.type === "book")
              .map((book) => {
                const key = `${b.blockId}:${book.id}`;
                const meta = linkMetaByKey[key] ?? {
                  relation: null,
                  stage: null,
                };
                return (
                  <div
                    key={`link-${book.id}`}
                    className="flex items-center gap-1 text-[11px]"
                  >
                    <select
                      aria-label={`Relation to ${book.name}`}
                      value={meta.relation ?? ""}
                      onChange={(e) =>
                        onUpdateBookLink(
                          b.blockId,
                          book.id,
                          (e.target.value as BlockRelation) || null,
                          meta.stage
                        )
                      }
                      className="px-1.5 py-0.5"
                      style={{
                        backgroundColor: "var(--paper-2)",
                        color: "var(--muted)",
                        borderRadius: "var(--radius)",
                        border: "1px solid var(--rule)",
                      }}
                    >
                      <option value="">Link…</option>
                      {RELATION_OPTIONS.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={`Stage for ${book.name}`}
                      value={meta.stage ?? ""}
                      onChange={(e) =>
                        onUpdateBookLink(
                          b.blockId,
                          book.id,
                          meta.relation,
                          e.target.value
                            ? (Number(e.target.value) as BookChainStage)
                            : null
                        )
                      }
                      className="px-1.5 py-0.5"
                      style={{
                        backgroundColor: "var(--paper-2)",
                        color: "var(--muted)",
                        borderRadius: "var(--radius)",
                        border: "1px solid var(--rule)",
                      }}
                    >
                      <option value="">Step…</option>
                      {STAGE_OPTIONS.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}

            {linkingBlockId === b.blockId ? (
              <div
                className="flex flex-col gap-1.5 p-2"
                style={{
                  backgroundColor: "var(--paper-2)",
                  borderRadius: "var(--radius)",
                  boxShadow: "var(--shadow)",
                }}
              >
                <div className="flex items-center justify-between text-[12px]">
                  <div className="flex gap-2">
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
                        className="cursor-pointer underline-offset-2"
                        style={{
                          color:
                            linkKind === k ? "var(--accent)" : "var(--muted)",
                          textDecoration: linkKind === k ? "underline" : "none",
                        }}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setLinkingBlockId(null)}
                    className="cursor-pointer text-[11px]"
                    style={{ color: "var(--muted)" }}
                  >
                    Close
                  </button>
                </div>

                <input
                  autoFocus
                  type="text"
                  value={linkQuery}
                  onChange={(e) => setLinkQuery(e.target.value)}
                  placeholder="Find an entry moment…"
                  className="px-2 py-1 text-[13px]"
                  style={{
                    backgroundColor: "var(--paper)",
                    color: "var(--ink)",
                    borderRadius: "var(--radius)",
                    border: "1px solid var(--rule)",
                  }}
                />

                {linkResults.length > 0 ? (
                  <div className="flex max-h-36 flex-col gap-1 overflow-y-auto">
                    {linkResults.slice(0, 5).map((r) => (
                      <button
                        key={r.blockId}
                        type="button"
                        onClick={() => {
                          onLinkBlocks(b.blockId, r.blockId, linkKind);
                          setLinkingBlockId(null);
                        }}
                        className="cursor-pointer p-1.5 text-left hover:opacity-80"
                        style={{
                          backgroundColor: "var(--paper)",
                          borderRadius: "var(--radius)",
                        }}
                      >
                        <div
                          className="font-handwritten text-[15px]"
                          style={{ color: "var(--muted)" }}
                        >
                          {formatDateHeader(r.entryDate).fullDate}
                        </div>
                        <div
                          className="truncate text-[12px]"
                          style={{ color: "var(--ink)" }}
                        >
                          {r.text || "(Moment)"}
                        </div>
                      </button>
                    ))}
                  </div>
                ) : linkQuery.trim() ? (
                  <span
                    className="text-[12px] italic"
                    style={{ color: "var(--muted)" }}
                  >
                    No matching entries.
                  </span>
                ) : null}
              </div>
            ) : null}

            {tagInputBlockId === b.blockId ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const val = tagInput
                    .trim()
                    .replace(/^[#@]/, "")
                    .replace(/^growth:/i, "");
                  if (!val) {
                    setTagInputBlockId(null);
                    return;
                  }
                  const existing = allEntities.find(
                    (ent) =>
                      ent.type === tagKind &&
                      ent.name.toLowerCase() === val.toLowerCase()
                  );
                  onQuickAddTag(
                    b.blockId,
                    tagKind,
                    existing ? { entityId: existing.id } : { name: val }
                  );
                  setTagInput("");
                  setTagInputBlockId(null);
                }}
                className="flex flex-col gap-1.5 p-2"
                style={{
                  backgroundColor: "var(--paper-2)",
                  borderRadius: "var(--radius)",
                  boxShadow: "var(--shadow)",
                }}
              >
                <div className="flex flex-wrap gap-2 text-[12px]">
                  {(
                    [
                      ["theme", "#Theme"],
                      ["person", "@Person"],
                      ["book", "Book"],
                      ["trait", "Growth"],
                    ] as Array<[EntityType, string]>
                  ).map(([kind, label]) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setTagKind(kind)}
                      className="cursor-pointer underline-offset-2"
                      style={{
                        color:
                          tagKind === kind ? "var(--accent)" : "var(--muted)",
                        textDecoration:
                          tagKind === kind ? "underline" : "none",
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <input
                  autoFocus
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  placeholder={
                    tagKind === "theme"
                      ? "Career"
                      : tagKind === "person"
                      ? "Rahul"
                      : tagKind === "book"
                      ? "Book title"
                      : "Patience"
                  }
                  className="px-2 py-1 text-[14px]"
                  style={{
                    backgroundColor: "var(--paper)",
                    color: "var(--ink)",
                    borderRadius: "var(--radius)",
                    border: "1px solid var(--rule)",
                  }}
                />
                {tagKind === "book" && bookEntities.length > 0 ? (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {bookEntities.slice(0, 4).map((bk) => (
                      <button
                        key={bk.id}
                        type="button"
                        onClick={() => {
                          onQuickAddTag(b.blockId, "book", { entityId: bk.id });
                          setTagInputBlockId(null);
                        }}
                        className="cursor-pointer truncate px-1.5 py-0.5 text-[11px]"
                        style={{
                          backgroundColor: "var(--tag-book-bg)",
                          color: "var(--ink)",
                          borderRadius: "var(--radius)",
                        }}
                      >
                        {bk.name}
                      </button>
                    ))}
                  </div>
                ) : null}
              </form>
            ) : null}

            {editingNoteBlockId === b.blockId ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSaveNote(b.blockId, noteDraft.trim());
                  setEditingNoteBlockId(null);
                }}
                className="flex flex-col gap-1.5"
              >
                <textarea
                  autoFocus
                  rows={2}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="A quiet note in the margin…"
                  className="w-full resize-none px-2 py-1 text-[13px] leading-snug"
                  style={{
                    backgroundColor: "var(--paper-2)",
                    color: "var(--ink)",
                    borderRadius: "var(--radius)",
                    borderLeft: "2px solid var(--accent)",
                  }}
                />
                <div className="flex justify-end gap-2 text-[12px]">
                  <button
                    type="button"
                    onClick={() => setEditingNoteBlockId(null)}
                    className="cursor-pointer"
                    style={{ color: "var(--muted)" }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="cursor-pointer"
                    style={{ color: "var(--accent)" }}
                  >
                    Save note
                  </button>
                </div>
              </form>
            ) : b.note ? (
              <button
                type="button"
                onClick={() => {
                  setEditingNoteBlockId(b.blockId);
                  setNoteDraft(b.note);
                }}
                className="cursor-pointer pl-2.5 text-left text-[13px] leading-snug italic"
                style={{
                  color: "var(--muted)",
                  borderLeft: "2px solid var(--rule)",
                }}
              >
                {b.note}
              </button>
            ) : null}
          </div>
        );
      })}
    </aside>
  );
}

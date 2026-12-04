"use client";

import { useState } from "react";
import { MoreHorizontal, Plus } from "lucide-react";
import type { Entity, EntityType } from "@/lib/types";
import { PaperTag } from "@/components/PaperTag";

export interface MarginBlockLayout {
  blockId: string;
  top: number;
  note: string;
}

interface MarginColumnProps {
  blocks: MarginBlockLayout[];
  tagsByBlockId: Record<string, Entity[]>;
  allEntities: Entity[];
  activeBlockId: string | null;
  onRemoveTag: (blockId: string, entityId: string) => void;
  onQuickAddTag: (blockId: string, type: EntityType, nameOrId: { entityId?: string; name?: string }) => void;
  onSaveNote: (blockId: string, note: string) => void;
  onRequestDeleteBlock: (blockId: string) => void;
}

export function MarginColumn({
  blocks,
  tagsByBlockId,
  allEntities,
  activeBlockId,
  onRemoveTag,
  onQuickAddTag,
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

  // Prevent overlapping margin rows if consecutive paragraphs are very short
  const positionedBlocks: Array<MarginBlockLayout & { adjustedTop: number }> = [];
  let minNextTop = 0;
  for (const b of blocks) {
    const adjustedTop = Math.max(b.top, minNextTop);
    positionedBlocks.push({ ...b, adjustedTop });
    const hasTags = (tagsByBlockId[b.blockId]?.length ?? 0) > 0;
    const hasNote = Boolean(b.note);
    const estHeight = hasTags || hasNote ? 44 : 28;
    minNextTop = adjustedTop + estHeight;
  }

  return (
    <aside
      aria-label="Margin notes and tags"
      className="relative w-[220px] shrink-0"
    >
      {positionedBlocks.map((b) => {
        const tags = tagsByBlockId[b.blockId] ?? [];
        const isActive =
          activeBlockId === b.blockId ||
          openMenuBlockId === b.blockId ||
          editingNoteBlockId === b.blockId ||
          tagInputBlockId === b.blockId;

        return (
          <div
            key={b.blockId}
            className="group absolute right-0 left-0 flex flex-col gap-1.5 transition-[top] duration-150 ease-out"
            style={{ top: `${b.adjustedTop}px` }}
          >
            <div className="flex flex-wrap items-start justify-between gap-1.5">
              <div className="flex flex-wrap gap-1.5">
                {tags.map((entity) => (
                  <PaperTag
                    key={entity.id}
                    entity={entity}
                    onRemove={(entityId) => onRemoveTag(b.blockId, entityId)}
                  />
                ))}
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
                    className="absolute top-full right-0 z-30 mt-1 w-44 p-1.5"
                    style={{
                      backgroundColor: "var(--paper-2)",
                      borderRadius: "var(--radius)",
                      boxShadow: "var(--shadow-hover)",
                      border: "1px solid var(--rule)",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuBlockId(null);
                        setTagInputBlockId(b.blockId);
                        setTagKind("theme");
                        setTagInput("");
                      }}
                      className="flex w-full cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-left text-[14px] hover:opacity-80"
                      style={{ color: "var(--ink)" }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add #theme / @person</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuBlockId(null);
                        setEditingNoteBlockId(b.blockId);
                        setNoteDraft(b.note);
                      }}
                      className="flex w-full cursor-pointer items-center px-2.5 py-1.5 text-left text-[14px] hover:opacity-80"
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
                      className="flex w-full cursor-pointer items-center px-2.5 py-1.5 text-left text-[14px] hover:opacity-80"
                      style={{ color: "var(--danger)" }}
                    >
                      Tear out
                    </button>
                  </div>
                ) : null}
              </div>
            </div>

            {tagInputBlockId === b.blockId ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const val = tagInput.trim().replace(/^[#@]/, "");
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
                <div className="flex gap-2 text-[12px]">
                  <button
                    type="button"
                    onClick={() => setTagKind("theme")}
                    className="cursor-pointer underline-offset-2"
                    style={{
                      color:
                        tagKind === "theme" ? "var(--accent)" : "var(--muted)",
                      textDecoration:
                        tagKind === "theme" ? "underline" : "none",
                    }}
                  >
                    #Theme
                  </button>
                  <button
                    type="button"
                    onClick={() => setTagKind("person")}
                    className="cursor-pointer underline-offset-2"
                    style={{
                      color:
                        tagKind === "person" ? "var(--accent)" : "var(--muted)",
                      textDecoration:
                        tagKind === "person" ? "underline" : "none",
                    }}
                  >
                    @Person
                  </button>
                </div>
                <input
                  autoFocus
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  placeholder={tagKind === "theme" ? "Career" : "Rahul"}
                  className="px-2 py-1 text-[14px]"
                  style={{
                    backgroundColor: "var(--paper)",
                    color: "var(--ink)",
                    borderRadius: "var(--radius)",
                    border: "1px solid var(--rule)",
                  }}
                />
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

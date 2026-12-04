"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import type {
  BlockContent,
  BlockWithTags,
  Entity,
  EntityType,
  Sentiment,
  TipTapNodeJSON,
} from "@/lib/types";
import {
  attachEntityToBlock,
  createOrGetEntity,
  deleteBlockAction,
  detachEntityFromBlock,
  restoreBlockAction,
  saveEntryBlocks,
  updateBlockNoteAction,
} from "@/lib/actions";
import { BlockIdExtension } from "@/components/editor/BlockIdExtension";
import {
  createEntitySuggestionExtension,
  type SuggestionItem,
} from "@/components/editor/EntitySuggestionExtension";
import { MarginColumn, type MarginBlockLayout } from "@/components/MarginColumn";
import { SaveIndicator, type SaveStatus } from "@/components/SaveIndicator";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { UndoToast } from "@/components/UndoToast";

interface EntryEditorProps {
  date: string;
  initialBlocks: BlockWithTags[];
  initialEntities: Entity[];
}

interface SerializedBlock {
  id: string;
  position: number;
  content: BlockContent;
}

interface DeletedBlockSnapshot {
  id: string;
  position: number;
  content: BlockContent;
  sentiment: Sentiment | null;
  importance: number | null;
  entityIds: string[];
  entities: Entity[];
}

function extractNodePlainText(node: TipTapNodeJSON): string {
  if (typeof node.text === "string") return node.text;
  if (!Array.isArray(node.content)) return "";
  return node.content.map(extractNodePlainText).join("");
}

function buildInitialDoc(blocks: BlockWithTags[]): TipTapNodeJSON {
  if (blocks.length === 0) {
    return {
      type: "doc",
      content: [
        {
          type: "paragraph",
          attrs: { blockId: crypto.randomUUID() },
        },
      ],
    };
  }

  return {
    type: "doc",
    content: blocks.map((b) => {
      const node = b.content?.node;
      if (node && typeof node === "object" && node.type) {
        return {
          ...node,
          attrs: {
            ...(node.attrs ?? {}),
            blockId: b.id,
          },
        };
      }
      return {
        type: "paragraph",
        attrs: { blockId: b.id },
        content: b.content?.text
          ? [{ type: "text", text: b.content.text }]
          : undefined,
      };
    }),
  };
}

function serializeDoc(
  editor: Editor,
  notesMap: Record<string, string>
): SerializedBlock[] {
  const json = editor.getJSON() as TipTapNodeJSON;
  const children = json.content ?? [];
  return children.map((node, idx) => {
    const id =
      (node.attrs?.blockId as string | undefined) ?? crypto.randomUUID();
    const text = extractNodePlainText(node);
    const note = notesMap[id];
    return {
      id,
      position: idx,
      content: {
        type: node.type,
        text,
        node,
        ...(note ? { note } : {}),
      },
    };
  });
}

export function EntryEditor({
  date,
  initialBlocks,
  initialEntities,
}: EntryEditorProps) {
  const draftKey = `journal-draft:${date}`;
  const [entities, setEntities] = useState<Entity[]>(initialEntities);
  const entitiesRef = useRef<Entity[]>(initialEntities);
  entitiesRef.current = entities;

  const [tagsByBlockId, setTagsByBlockId] = useState<Record<string, Entity[]>>(
    () => {
      const map: Record<string, Entity[]> = {};
      for (const b of initialBlocks) {
        if (b.tags.length > 0) {
          map[b.id] = b.tags.map((t) => t.entity);
        }
      }
      return map;
    }
  );

  const notesByBlockIdRef = useRef<Record<string, string>>({});
  useEffect(() => {
    const notes: Record<string, string> = {};
    for (const b of initialBlocks) {
      if (b.content?.note) {
        notes[b.id] = b.content.note;
      }
    }
    notesByBlockIdRef.current = notes;
  }, [initialBlocks]);

  const metadataByBlockIdRef = useRef<
    Record<string, { sentiment: Sentiment | null; importance: number | null }>
  >({});
  useEffect(() => {
    const meta: Record<
      string,
      { sentiment: Sentiment | null; importance: number | null }
    > = {};
    for (const b of initialBlocks) {
      meta[b.id] = { sentiment: b.sentiment, importance: b.importance };
    }
    metadataByBlockIdRef.current = meta;
  }, [initialBlocks]);

  const [saveStatus, setSaveStatus] = useState<SaveStatus>(
    initialBlocks.length > 0 ? "saved" : "idle"
  );
  const [marginLayouts, setMarginLayouts] = useState<MarginBlockLayout[]>([]);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [confirmDeleteBlockId, setConfirmDeleteBlockId] = useState<
    string | null
  >(null);
  const [undoSnapshot, setUndoSnapshot] = useState<DeletedBlockSnapshot | null>(
    null
  );

  const editorWrapRef = useRef<HTMLDivElement>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const initialDoc = useMemo(
    () => buildInitialDoc(initialBlocks),
    [initialBlocks]
  );

  const flushSave = useCallback(
    async (editorInstance: Editor) => {
      const blocks = serializeDoc(editorInstance, notesByBlockIdRef.current);
      setSaveStatus("saving");
      try {
        await saveEntryBlocks({ date, blocks });
        localStorage.setItem(
          draftKey,
          JSON.stringify({ synced: true, updatedAt: Date.now(), blocks })
        );
        setSaveStatus("saved");
      } catch {
        localStorage.setItem(
          draftKey,
          JSON.stringify({ synced: false, updatedAt: Date.now(), blocks })
        );
        setSaveStatus("error");
      }
    },
    [date, draftKey]
  );

  const scheduleAutosave = useCallback(
    (editorInstance: Editor) => {
      const blocks = serializeDoc(editorInstance, notesByBlockIdRef.current);
      localStorage.setItem(
        draftKey,
        JSON.stringify({ synced: false, updatedAt: Date.now(), blocks })
      );
      setSaveStatus("saving");

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        void flushSave(editorInstance);
      }, 800);
    },
    [draftKey, flushSave]
  );

  const handleSelectSuggestion = useCallback(
    async ({
      editor: ed,
      range,
      item,
      blockId,
    }: {
      editor: Editor;
      range: { from: number; to: number };
      item: SuggestionItem;
      blockId: string | null;
    }) => {
      ed.chain().focus().deleteRange(range).run();

      const targetBlockId = blockId;
      if (!targetBlockId) return;

      let resolvedEntity: Entity | undefined;
      if (item.id) {
        resolvedEntity = entitiesRef.current.find((e) => e.id === item.id);
      }
      if (!resolvedEntity) {
        resolvedEntity = await createOrGetEntity({
          type: item.type,
          name: item.name,
        });
        setEntities((prev) =>
          prev.some((e) => e.id === resolvedEntity!.id)
            ? prev
            : [...prev, resolvedEntity!]
        );
      }

      const entity = resolvedEntity;
      setTagsByBlockId((prev) => {
        const current = prev[targetBlockId] ?? [];
        if (current.some((e) => e.id === entity.id)) return prev;
        return { ...prev, [targetBlockId]: [...current, entity] };
      });

      const currentBlocks = serializeDoc(ed, notesByBlockIdRef.current);
      const targetBlock = currentBlocks.find((b) => b.id === targetBlockId);
      if (targetBlock) {
        await attachEntityToBlock({
          entryDate: date,
          blockId: targetBlockId,
          entityId: entity.id,
          position: targetBlock.position,
          content: targetBlock.content,
        });
        setSaveStatus("saved");
      }
    },
    [date]
  );

  const themeExtension = useMemo(
    () =>
      createEntitySuggestionExtension({
        char: "#",
        pluginKeyName: "themeSuggestion",
        getEntities: () => entitiesRef.current,
        allowedTypes: ["theme", "trait", "goal"],
        defaultCreateType: "theme",
        onSelectEntity: (params) => {
          void handleSelectSuggestion(params);
        },
      }),
    [handleSelectSuggestion]
  );

  const personExtension = useMemo(
    () =>
      createEntitySuggestionExtension({
        char: "@",
        pluginKeyName: "personSuggestion",
        getEntities: () => entitiesRef.current,
        allowedTypes: ["person"],
        defaultCreateType: "person",
        onSelectEntity: (params) => {
          void handleSelectSuggestion(params);
        },
      }),
    [handleSelectSuggestion]
  );

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Placeholder.configure({
        placeholder:
          "Nothing here yet. Whatever happens today, it'll be waiting here next year.",
      }),
      BlockIdExtension,
      themeExtension,
      personExtension,
    ],
    content: initialDoc,
    onUpdate: ({ editor: ed }) => {
      scheduleAutosave(ed);
    },
    onSelectionUpdate: ({ editor: ed }) => {
      const { $from } = ed.state.selection;
      for (let d = $from.depth; d >= 1; d--) {
        const node = $from.node(d);
        if (node.isBlock && typeof node.attrs.blockId === "string") {
          setActiveBlockId(node.attrs.blockId);
          return;
        }
      }
    },
  });

  const measureBlocks = useCallback(() => {
    const container = editorWrapRef.current;
    if (!container) return;
    const containerRect = container.getBoundingClientRect();
    const blockEls = container.querySelectorAll<HTMLElement>("[data-block-id]");
    const nextLayouts: MarginBlockLayout[] = [];
    blockEls.forEach((el) => {
      const id = el.getAttribute("data-block-id");
      if (!id) return;
      const rect = el.getBoundingClientRect();
      nextLayouts.push({
        blockId: id,
        top: Math.max(0, rect.top - containerRect.top),
        note: notesByBlockIdRef.current[id] ?? "",
      });
    });
    setMarginLayouts(nextLayouts);
  }, []);

  useEffect(() => {
    if (!editor) return;
    measureBlocks();
    const onTxn = () => {
      requestAnimationFrame(measureBlocks);
    };
    editor.on("transaction", onTxn);
    const ro = new ResizeObserver(measureBlocks);
    if (editorWrapRef.current) ro.observe(editorWrapRef.current);
    return () => {
      editor.off("transaction", onTxn);
      ro.disconnect();
    };
  }, [editor, measureBlocks]);

  // Recover any unsaved localStorage draft if a previous save failed
  useEffect(() => {
    if (!editor) return;
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        synced?: boolean;
        blocks?: SerializedBlock[];
      };
      if (parsed.synced === false && Array.isArray(parsed.blocks) && parsed.blocks.length > 0) {
        editor.commands.setContent({
          type: "doc",
          content: parsed.blocks.map((b) => b.content.node),
        });
        void flushSave(editor);
      }
    } catch {
      // Ignore malformed local draft
    }
  }, [editor, draftKey, flushSave]);

  // ⌘Enter / Ctrl+Enter inserts a new paragraph block
  useEffect(() => {
    if (!editor) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        editor.chain().focus().splitBlock().run();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editor]);

  // Scroll & highlight when navigated via /journal/[date]#block-id
  useEffect(() => {
    if (!editor) return;
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash) return;
    const target = editorWrapRef.current?.querySelector<HTMLElement>(
      `[data-block-id="${hash}"]`
    );
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      target.classList.add("block-highlight");
      const timer = setTimeout(() => {
        target.classList.remove("block-highlight");
      }, 1900);
      return () => clearTimeout(timer);
    }
  }, [editor]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  const handleRemoveTag = async (blockId: string, entityId: string) => {
    setTagsByBlockId((prev) => ({
      ...prev,
      [blockId]: (prev[blockId] ?? []).filter((e) => e.id !== entityId),
    }));
    await detachEntityFromBlock({ entryDate: date, blockId, entityId });
  };

  const handleQuickAddTag = async (
    blockId: string,
    type: EntityType,
    nameOrId: { entityId?: string; name?: string }
  ) => {
    if (!editor) return;
    let entity: Entity | undefined;
    if (nameOrId.entityId) {
      entity = entities.find((e) => e.id === nameOrId.entityId);
    } else if (nameOrId.name) {
      entity = await createOrGetEntity({ type, name: nameOrId.name });
      setEntities((prev) =>
        prev.some((e) => e.id === entity!.id) ? prev : [...prev, entity!]
      );
    }
    if (!entity) return;

    setTagsByBlockId((prev) => {
      const current = prev[blockId] ?? [];
      if (current.some((e) => e.id === entity!.id)) return prev;
      return { ...prev, [blockId]: [...current, entity!] };
    });

    const blocks = serializeDoc(editor, notesByBlockIdRef.current);
    const target = blocks.find((b) => b.id === blockId);
    if (target) {
      await attachEntityToBlock({
        entryDate: date,
        blockId,
        entityId: entity.id,
        position: target.position,
        content: target.content,
      });
      setSaveStatus("saved");
    }
  };

  const handleSaveNote = async (blockId: string, note: string) => {
    if (!editor) return;
    if (note) {
      notesByBlockIdRef.current[blockId] = note;
    } else {
      delete notesByBlockIdRef.current[blockId];
    }
    measureBlocks();
    const blocks = serializeDoc(editor, notesByBlockIdRef.current);
    const target = blocks.find((b) => b.id === blockId);
    if (target) {
      setSaveStatus("saving");
      await updateBlockNoteAction({
        entryDate: date,
        blockId,
        position: target.position,
        content: target.content,
      });
      setSaveStatus("saved");
    }
  };

  const handleConfirmDelete = async () => {
    if (!editor || !confirmDeleteBlockId) return;
    const blockId = confirmDeleteBlockId;
    setConfirmDeleteBlockId(null);

    const serialized = serializeDoc(editor, notesByBlockIdRef.current);
    const target = serialized.find((b) => b.id === blockId);
    const attachedEntities = tagsByBlockId[blockId] ?? [];
    const meta = metadataByBlockIdRef.current[blockId] ?? {
      sentiment: null,
      importance: null,
    };

    // Remove node from TipTap document
    let foundFrom = -1;
    let foundTo = -1;
    editor.state.doc.forEach((node, offset) => {
      if (node.attrs.blockId === blockId) {
        foundFrom = offset;
        foundTo = offset + node.nodeSize;
      }
    });

    if (foundFrom >= 0) {
      if (editor.state.doc.childCount === 1) {
        editor.commands.setContent({
          type: "doc",
          content: [{ type: "paragraph", attrs: { blockId: crypto.randomUUID() } }],
        });
      } else {
        editor
          .chain()
          .focus()
          .deleteRange({ from: foundFrom, to: foundTo })
          .run();
      }
    }

    setTagsByBlockId((prev) => {
      const next = { ...prev };
      delete next[blockId];
      return next;
    });
    delete notesByBlockIdRef.current[blockId];

    if (target) {
      setUndoSnapshot({
        id: blockId,
        position: target.position,
        content: target.content,
        sentiment: meta.sentiment,
        importance: meta.importance,
        entityIds: attachedEntities.map((e) => e.id),
        entities: attachedEntities,
      });

      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      undoTimerRef.current = setTimeout(() => {
        setUndoSnapshot(null);
      }, 6000);
    }

    await deleteBlockAction({ entryDate: date, blockId });
  };

  const handleUndoDelete = async () => {
    if (!editor || !undoSnapshot) return;
    const snap = undoSnapshot;
    setUndoSnapshot(null);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);

    const current = serializeDoc(editor, notesByBlockIdRef.current);
    const isSingleEmpty =
      current.length === 1 && current[0]?.content.text.trim() === "";
    const restoredNodes: TipTapNodeJSON[] = isSingleEmpty
      ? [snap.content.node]
      : [
          ...current.slice(0, snap.position).map((b) => b.content.node),
          snap.content.node,
          ...current.slice(snap.position).map((b) => b.content.node),
        ];

    editor.commands.setContent({ type: "doc", content: restoredNodes });

    if (snap.entities.length > 0) {
      setTagsByBlockId((prev) => ({ ...prev, [snap.id]: snap.entities }));
    }
    if (snap.content.note) {
      notesByBlockIdRef.current[snap.id] = snap.content.note;
    }

    await restoreBlockAction({
      entryDate: date,
      block: {
        id: snap.id,
        position: snap.position,
        content: snap.content,
        sentiment: snap.sentiment,
        importance: snap.importance,
        entityIds: snap.entityIds,
      },
    });
    setSaveStatus("saved");
  };

  return (
    <div className="relative">
      <div className="flex items-start gap-10">
        {/* Writing column: 640px */}
        <div
          ref={editorWrapRef}
          className="journal-editor w-[640px] shrink-0"
        >
          <EditorContent editor={editor} />
          <p className="mt-6 text-[13px]" style={{ color: "var(--muted)" }}>
            Type <span className="font-handwritten text-[16px]">#theme</span> or{" "}
            <span className="font-handwritten text-[16px]">@person</span> anywhere
            in a paragraph to tag it in the margin.
          </p>
        </div>

        {/* Margin column: 220px */}
        <div className="flex min-h-[380px] w-[220px] shrink-0 flex-col justify-between">
          <MarginColumn
            blocks={marginLayouts}
            tagsByBlockId={tagsByBlockId}
            allEntities={entities}
            activeBlockId={activeBlockId}
            onRemoveTag={(bId, eId) => void handleRemoveTag(bId, eId)}
            onQuickAddTag={(bId, t, n) => void handleQuickAddTag(bId, t, n)}
            onSaveNote={(bId, note) => void handleSaveNote(bId, note)}
            onRequestDeleteBlock={(bId) => setConfirmDeleteBlockId(bId)}
          />

          <div className="mt-auto pt-8 text-right">
            <SaveIndicator status={saveStatus} />
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDeleteBlockId)}
        title="Tear this page out?"
        description="You'll have a few seconds to undo if you change your mind."
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setConfirmDeleteBlockId(null)}
      />

      <UndoToast
        open={Boolean(undoSnapshot)}
        message="Page torn out."
        onUndo={() => void handleUndoDelete()}
        onDismiss={() => setUndoSnapshot(null)}
      />
    </div>
  );
}

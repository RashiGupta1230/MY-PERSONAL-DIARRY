"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { ImagePlus } from "lucide-react";
import type {
  BookChainStage,
  BlockContent,
  BlockLinkKind,
  BlockRelation,
  BlockWithTags,
  Entity,
  EntityType,
  MediaItem,
  Sentiment,
  TipTapNodeJSON,
} from "@/lib/types";
import {
  attachEntityToBlock,
  createBlockLinkAction,
  createOrGetEntity,
  deleteBlockAction,
  detachEntityFromBlock,
  restoreBlockAction,
  saveEntryBlocks,
  updateBlockEntityLinkAction,
  updateBlockImportanceAction,
  updateBlockNoteAction,
  updateBlockSentimentAction,
  updateBlockTraitValueAction,
  uploadBlockPhotoAction,
} from "@/lib/actions";
import { preparePhotoForUpload } from "@/lib/photoClient";
import { BlockIdExtension } from "@/components/editor/BlockIdExtension";
import {
  createEntitySuggestionExtension,
  type SuggestionItem,
} from "@/components/editor/EntitySuggestionExtension";
import {
  PhotoBlockExtension,
  type PhotoBlockStorage,
} from "@/components/editor/PhotoBlockExtension";
import {
  createSlashMenuExtension,
  type SlashMenuItem,
} from "@/components/editor/SlashMenuExtension";
import { MarginColumn, type MarginBlockLayout } from "@/components/MarginColumn";
import { SaveIndicator, type SaveStatus } from "@/components/SaveIndicator";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { UndoToast } from "@/components/UndoToast";
import { Lightbox } from "@/components/Lightbox";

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

interface BlockMediaState {
  media?: MediaItem;
  previewUrl?: string;
  uploading?: boolean;
}

function extractNodePlainText(node: TipTapNodeJSON): string {
  if (node.type === "photoBlock") {
    const caption = String(node.attrs?.caption ?? "").trim();
    const alt = String(node.attrs?.alt ?? "").trim();
    return caption || alt || "";
  }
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
    const caption =
      node.type === "photoBlock"
        ? (node.attrs?.caption as string | undefined)
        : undefined;
    const alt =
      node.type === "photoBlock"
        ? (node.attrs?.alt as string | undefined)
        : undefined;

    return {
      id,
      position: idx,
      content: {
        type: node.type,
        text,
        node,
        ...(note ? { note } : {}),
        ...(caption ? { caption } : {}),
        ...(alt ? { alt } : {}),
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
  const tagsByBlockIdRef = useRef(tagsByBlockId);
  tagsByBlockIdRef.current = tagsByBlockId;

  const [mediaByBlockId, setMediaByBlockId] = useState<
    Record<string, BlockMediaState>
  >(() => {
    const map: Record<string, BlockMediaState> = {};
    for (const b of initialBlocks) {
      if (b.media && b.media.length > 0) {
        map[b.id] = { media: b.media[0] };
      }
    }
    return map;
  });
  const mediaByBlockIdRef = useRef(mediaByBlockId);
  mediaByBlockIdRef.current = mediaByBlockId;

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
  const [sentimentsByBlockId, setSentimentsByBlockId] = useState<
    Record<string, Sentiment | null>
  >(() => {
    const map: Record<string, Sentiment | null> = {};
    for (const b of initialBlocks) {
      if (b.sentiment) map[b.id] = b.sentiment;
    }
    return map;
  });
  const [importanceByBlockId, setImportanceByBlockId] = useState<
    Record<string, number | null>
  >(() => {
    const map: Record<string, number | null> = {};
    for (const b of initialBlocks) {
      if (b.importance !== null) map[b.id] = b.importance;
    }
    return map;
  });
  const [traitValuesByKey, setTraitValuesByKey] = useState<
    Record<string, number>
  >(() => {
    const map: Record<string, number> = {};
    for (const b of initialBlocks) {
      for (const t of b.tags) {
        if (t.entity.type === "trait" && typeof t.value === "number") {
          map[`${b.id}:${t.entity.id}`] = t.value;
        }
      }
    }
    return map;
  });
  const [linkMetaByKey, setLinkMetaByKey] = useState<
    Record<
      string,
      { relation: BlockRelation | null; stage: BookChainStage | null }
    >
  >(() => {
    const map: Record<
      string,
      { relation: BlockRelation | null; stage: BookChainStage | null }
    > = {};
    for (const b of initialBlocks) {
      for (const t of b.tags) {
        if (t.relation || t.value) {
          const validStage =
            t.value === 1 || t.value === 2 || t.value === 3 || t.value === 4
              ? (t.value as BookChainStage)
              : null;
          map[`${b.id}:${t.entity.id}`] = {
            relation: t.relation,
            stage: validStage,
          };
        }
      }
    }
    return map;
  });
  const [requestedBookTagBlockId, setRequestedBookTagBlockId] = useState<
    string | null
  >(null);
  const [marginLayouts, setMarginLayouts] = useState<MarginBlockLayout[]>([]);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const activeBlockIdRef = useRef<string | null>(null);
  activeBlockIdRef.current = activeBlockId;

  const [confirmDeleteBlockId, setConfirmDeleteBlockId] = useState<
    string | null
  >(null);
  const [undoSnapshot, setUndoSnapshot] = useState<DeletedBlockSnapshot | null>(
    null
  );
  const [lightboxBlockId, setLightboxBlockId] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const editorWrapRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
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
        const defaultValue = entity.type === "trait" ? 3 : null;
        if (defaultValue !== null) {
          setTraitValuesByKey((prev) => ({
            ...prev,
            [`${targetBlockId}:${entity.id}`]: defaultValue,
          }));
        }
        await attachEntityToBlock({
          entryDate: date,
          blockId: targetBlockId,
          entityId: entity.id,
          position: targetBlock.position,
          content: targetBlock.content,
          value: defaultValue,
        });
        setSaveStatus("saved");
      }
    },
    [date]
  );

  const handleSlashCommand = useCallback(
    ({
      editor: ed,
      range,
      item,
    }: {
      editor: Editor;
      range: { from: number; to: number };
      item: SlashMenuItem;
    }) => {
      ed.chain().focus().deleteRange(range).run();
      if (item.id === "photo") {
        fileInputRef.current?.click();
      } else if (item.id === "quote") {
        ed.chain().focus().toggleBlockquote().run();
      } else if (item.id === "book") {
        if (activeBlockIdRef.current) {
          setRequestedBookTagBlockId(activeBlockIdRef.current);
        }
      } else if (item.id === "paragraph") {
        ed.chain().focus().setParagraph().run();
      }
    },
    []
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

  const slashExtension = useMemo(
    () =>
      createSlashMenuExtension({
        onSelectCommand: handleSlashCommand,
      }),
    [handleSlashCommand]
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
      PhotoBlockExtension,
      themeExtension,
      personExtension,
      slashExtension,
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

  // Wire PhotoBlockExtension storage callbacks
  useEffect(() => {
    if (!editor) return;
    const storage = (editor.storage as { photoBlock?: PhotoBlockStorage })
      .photoBlock;
    if (!storage) return;
    storage.getMediaForBlock = (blockId: string) =>
      mediaByBlockIdRef.current[blockId];
    storage.onOpenLightbox = (blockId: string) => setLightboxBlockId(blockId);
    storage.onCommitCaption = () => {
      scheduleAutosave(editor);
    };
  }, [editor, scheduleAutosave]);

  const handleUploadPhotoFiles = useCallback(
    async (files: File[]) => {
      if (!editor || files.length === 0) return;

      const sourceBlockId = activeBlockIdRef.current;
      const inheritedEntities = sourceBlockId
        ? tagsByBlockIdRef.current[sourceBlockId] ?? []
        : [];

      for (const rawFile of files) {
        if (!rawFile.type.startsWith("image/")) continue;

        const newBlockId = crypto.randomUUID();
        const immediatePreview = URL.createObjectURL(rawFile);

        setMediaByBlockId((prev) => ({
          ...prev,
          [newBlockId]: { previewUrl: immediatePreview, uploading: true },
        }));

        if (inheritedEntities.length > 0) {
          setTagsByBlockId((prev) => ({
            ...prev,
            [newBlockId]: inheritedEntities,
          }));
        }

        // Insert photo block + trailing paragraph if needed
        editor
          .chain()
          .focus()
          .insertContent([
            {
              type: "photoBlock",
              attrs: { blockId: newBlockId, caption: "", alt: "" },
            },
            {
              type: "paragraph",
              attrs: { blockId: crypto.randomUUID() },
            },
          ])
          .run();

        try {
          setSaveStatus("saving");
          const prepared = await preparePhotoForUpload(rawFile);
          URL.revokeObjectURL(immediatePreview);

          setMediaByBlockId((prev) => ({
            ...prev,
            [newBlockId]: { previewUrl: prepared.previewUrl, uploading: true },
          }));

          const blocks = serializeDoc(editor, notesByBlockIdRef.current);
          const posIndex = blocks.findIndex((b) => b.id === newBlockId);
          const position = posIndex >= 0 ? posIndex : blocks.length;

          const formData = new FormData();
          formData.append("file", prepared.file);
          formData.append("entryDate", date);
          formData.append("blockId", newBlockId);
          formData.append("position", String(position));
          if (prepared.takenAt) formData.append("takenAt", prepared.takenAt);
          formData.append("width", String(prepared.width));
          formData.append("height", String(prepared.height));
          if (inheritedEntities.length > 0) {
            formData.append(
              "inheritEntityIds",
              JSON.stringify(inheritedEntities.map((e) => e.id))
            );
          }

          const { media } = await uploadBlockPhotoAction(formData);

          // Update TipTap node attributes with mediaId & dimensions
          editor.state.doc.forEach((node, offset) => {
            if (node.attrs.blockId === newBlockId) {
              const tr = editor.state.tr.setNodeMarkup(offset, undefined, {
                ...node.attrs,
                mediaId: media.id,
                width: media.width,
                height: media.height,
                takenAt: media.taken_at,
              });
              editor.view.dispatch(tr);
            }
          });

          setMediaByBlockId((prev) => ({
            ...prev,
            [newBlockId]: {
              media: {
                ...media,
                tags: inheritedEntities,
              },
              previewUrl: prepared.previewUrl,
              uploading: false,
            },
          }));
          setSaveStatus("saved");
        } catch {
          setMediaByBlockId((prev) => ({
            ...prev,
            [newBlockId]: { previewUrl: immediatePreview, uploading: false },
          }));
          setSaveStatus("error");
        }
      }
    },
    [date, editor]
  );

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
      if (
        parsed.synced === false &&
        Array.isArray(parsed.blocks) &&
        parsed.blocks.length > 0
      ) {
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

  // ⌘Enter new block + ⌘Shift+P photo picker
  useEffect(() => {
    if (!editor) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        editor.chain().focus().splitBlock().run();
      } else if (
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "p"
      ) {
        e.preventDefault();
        fileInputRef.current?.click();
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
      const defaultValue = entity.type === "trait" ? 3 : null;
      if (defaultValue !== null) {
        setTraitValuesByKey((prev) => ({
          ...prev,
          [`${blockId}:${entity!.id}`]: defaultValue,
        }));
      }
      await attachEntityToBlock({
        entryDate: date,
        blockId,
        entityId: entity.id,
        position: target.position,
        content: target.content,
        value: defaultValue,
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

  const handleUpdateSentiment = async (
    blockId: string,
    sentiment: Sentiment | null
  ) => {
    if (!editor) return;
    setSentimentsByBlockId((prev) => ({ ...prev, [blockId]: sentiment }));
    metadataByBlockIdRef.current[blockId] = {
      sentiment,
      importance: metadataByBlockIdRef.current[blockId]?.importance ?? null,
    };
    const blocks = serializeDoc(editor, notesByBlockIdRef.current);
    const target = blocks.find((b) => b.id === blockId);
    setSaveStatus("saving");
    await updateBlockSentimentAction({
      entryDate: date,
      blockId,
      sentiment,
      position: target?.position,
      content: target?.content,
    });
    setSaveStatus("saved");
  };

  const handleUpdateBookLink = async (
    blockId: string,
    entityId: string,
    relation: BlockRelation | null,
    stage: BookChainStage | null
  ) => {
    setLinkMetaByKey((prev) => ({
      ...prev,
      [`${blockId}:${entityId}`]: { relation, stage },
    }));
    setSaveStatus("saving");
    await updateBlockEntityLinkAction({
      blockId,
      entityId,
      relation,
      stage,
      entryDate: date,
    });
    setSaveStatus("saved");
  };

  const handleUpdateImportance = async (
    blockId: string,
    importance: number | null
  ) => {
    if (!editor) return;
    setImportanceByBlockId((prev) => ({ ...prev, [blockId]: importance }));
    metadataByBlockIdRef.current[blockId] = {
      sentiment: metadataByBlockIdRef.current[blockId]?.sentiment ?? null,
      importance,
    };
    const blocks = serializeDoc(editor, notesByBlockIdRef.current);
    const target = blocks.find((b) => b.id === blockId);
    setSaveStatus("saving");
    await updateBlockImportanceAction({
      entryDate: date,
      blockId,
      importance,
      position: target?.position,
      content: target?.content,
    });
    setSaveStatus("saved");
  };

  const handleUpdateTraitValue = async (
    blockId: string,
    entityId: string,
    value: number
  ) => {
    setTraitValuesByKey((prev) => ({
      ...prev,
      [`${blockId}:${entityId}`]: value,
    }));
    setSaveStatus("saving");
    await updateBlockTraitValueAction({
      entryDate: date,
      blockId,
      entityId,
      value,
    });
    setSaveStatus("saved");
  };

  const handleLinkBlocks = async (
    sourceBlockId: string,
    targetBlockId: string,
    kind: BlockLinkKind
  ) => {
    setSaveStatus("saving");
    await createBlockLinkAction({
      fromBlock: sourceBlockId,
      toBlock: targetBlockId,
      kind,
      entryDate: date,
    });
    setSaveStatus("saved");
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
          content: [
            { type: "paragraph", attrs: { blockId: crypto.randomUUID() } },
          ],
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

  // Build ordered list of entry photos for Lightbox navigation
  const entryPhotos = useMemo(() => {
    const items: MediaItem[] = [];
    for (const layout of marginLayouts) {
      const m = mediaByBlockId[layout.blockId]?.media;
      if (m && m.signedUrl) {
        items.push({
          ...m,
          tags: tagsByBlockId[layout.blockId] ?? m.tags ?? [],
        });
      }
    }
    return items;
  }, [marginLayouts, mediaByBlockId, tagsByBlockId]);

  const lightboxIndex = useMemo(() => {
    if (!lightboxBlockId) return null;
    const idx = entryPhotos.findIndex((p) => p.block_id === lightboxBlockId);
    return idx >= 0 ? idx : null;
  }, [entryPhotos, lightboxBlockId]);

  return (
    <div
      className="relative"
      onDragOver={(e) => {
        if (e.dataTransfer?.types.includes("Files")) {
          e.preventDefault();
          setIsDraggingFile(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) {
          setIsDraggingFile(false);
        }
      }}
      onDrop={(e) => {
        const files = Array.from(e.dataTransfer?.files ?? []).filter((f) =>
          f.type.startsWith("image/")
        );
        if (files.length > 0) {
          e.preventDefault();
          setIsDraggingFile(false);
          void handleUploadPhotoFiles(files);
        } else {
          setIsDraggingFile(false);
        }
      }}
      onPaste={(e) => {
        const files = Array.from(e.clipboardData?.files ?? []).filter((f) =>
          f.type.startsWith("image/")
        );
        if (files.length > 0) {
          e.preventDefault();
          void handleUploadPhotoFiles(files);
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length > 0) {
            void handleUploadPhotoFiles(files);
          }
          e.target.value = "";
        }}
      />

      {isDraggingFile ? (
        <div
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
          style={{
            backgroundColor: "var(--accent-soft)",
            opacity: 0.75,
            borderRadius: "var(--radius)",
            border: "2px dashed var(--accent)",
          }}
        >
          <span className="font-handwritten text-[30px]" style={{ color: "var(--ink)" }}>
            Drop to tape photograph onto this page
          </span>
        </div>
      ) : null}

      <div className="flex items-start gap-10">
        {/* Writing column: 640px */}
        <div ref={editorWrapRef} className="journal-editor w-[640px] shrink-0">
          <EditorContent editor={editor} />

          <div
            className="mt-6 flex flex-wrap items-center justify-between gap-4 text-[13px]"
            style={{ color: "var(--muted)" }}
          >
            <span>
              Type <span className="font-handwritten text-[16px]">#theme</span>,{" "}
              <span className="font-handwritten text-[16px]">@person</span>, or{" "}
              <span className="font-handwritten text-[16px]">/</span> for
              blocks.
            </span>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] transition-opacity hover:opacity-80"
              style={{ color: "var(--accent)" }}
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>Tape a photo (⌘⇧P)</span>
            </button>
          </div>
        </div>

        {/* Margin column: 220px */}
        <div className="flex min-h-[380px] w-[220px] shrink-0 flex-col justify-between">
          <MarginColumn
            blocks={marginLayouts}
            tagsByBlockId={tagsByBlockId}
            sentimentsByBlockId={sentimentsByBlockId}
            importanceByBlockId={importanceByBlockId}
            traitValuesByKey={traitValuesByKey}
            linkMetaByKey={linkMetaByKey}
            allEntities={entities}
            activeBlockId={activeBlockId}
            requestedBookTagBlockId={requestedBookTagBlockId}
            onClearRequestedBookTag={() => setRequestedBookTagBlockId(null)}
            onRemoveTag={(bId, eId) => void handleRemoveTag(bId, eId)}
            onQuickAddTag={(bId, t, n) => void handleQuickAddTag(bId, t, n)}
            onUpdateSentiment={(bId, s) => void handleUpdateSentiment(bId, s)}
            onUpdateImportance={(bId, imp) =>
              void handleUpdateImportance(bId, imp)
            }
            onUpdateTraitValue={(bId, eId, val) =>
              void handleUpdateTraitValue(bId, eId, val)
            }
            onLinkBlocks={(src, tgt, k) => void handleLinkBlocks(src, tgt, k)}
            onUpdateBookLink={(bId, eId, r, st) =>
              void handleUpdateBookLink(bId, eId, r, st)
            }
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

      <Lightbox
        items={entryPhotos}
        activeIndex={lightboxIndex}
        onChangeIndex={(nextIdx) => {
          const next = entryPhotos[nextIdx];
          if (next?.block_id) setLightboxBlockId(next.block_id);
        }}
        onClose={() => setLightboxBlockId(null)}
      />
    </div>
  );
}

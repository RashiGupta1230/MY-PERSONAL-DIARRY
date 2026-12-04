"use client";

import { Extension, type Editor, type Range } from "@tiptap/core";
import Suggestion, { type SuggestionProps } from "@tiptap/suggestion";
import { PluginKey } from "@tiptap/pm/state";
import type { Entity, EntityType } from "@/lib/types";
import { slugify } from "@/lib/utils";

export interface SuggestionItem {
  id: string | null;
  name: string;
  type: EntityType;
  isCreate?: boolean;
}

interface EntitySuggestionOptions {
  char: "#" | "@";
  pluginKeyName: string;
  getEntities: () => Entity[];
  allowedTypes: EntityType[];
  defaultCreateType: EntityType;
  onSelectEntity: (params: {
    editor: Editor;
    range: Range;
    item: SuggestionItem;
    blockId: string | null;
  }) => void;
}

function findBlockIdAtPos(editor: Editor, pos: number): string | null {
  const $pos = editor.state.doc.resolve(
    Math.max(0, Math.min(pos, editor.state.doc.content.size))
  );
  for (let depth = $pos.depth; depth >= 1; depth--) {
    const node = $pos.node(depth);
    if (node.isBlock && typeof node.attrs.blockId === "string") {
      return node.attrs.blockId;
    }
  }
  return null;
}

export function createEntitySuggestionExtension(
  options: EntitySuggestionOptions
) {
  return Extension.create({
    name: `entitySuggestion_${options.pluginKeyName}`,

    addProseMirrorPlugins() {
      let popupEl: HTMLDivElement | null = null;
      let selectedIndex = 0;
      let currentProps: SuggestionProps<SuggestionItem> | null = null;

      const destroyPopup = () => {
        if (popupEl) {
          popupEl.remove();
          popupEl = null;
        }
        currentProps = null;
      };

      const renderList = () => {
        if (!popupEl || !currentProps) return;
        const props = currentProps;
        const items = props.items;
        popupEl.innerHTML = "";

        if (items.length === 0) {
          const empty = document.createElement("div");
          empty.className = "px-3 py-2 text-[14px] italic";
          empty.style.color = "var(--muted)";
          empty.textContent =
            options.char === "#"
              ? "Type a theme name…"
              : "Type a person's name…";
          popupEl.appendChild(empty);
          return;
        }

        items.forEach((item, idx) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className =
            "flex w-full cursor-pointer items-center justify-between px-3 py-1.5 text-left text-[15px]";
          btn.style.backgroundColor =
            idx === selectedIndex ? "var(--accent-soft)" : "transparent";
          btn.style.color = "var(--ink)";
          btn.style.borderRadius = "var(--radius)";

          const label = document.createElement("span");
          label.className = item.isCreate ? "italic" : "font-handwritten text-[18px]";
          label.textContent = item.isCreate
            ? `Create ${options.char}${item.name}`
            : `${options.char}${item.name}`;

          const kind = document.createElement("span");
          kind.className = "text-[12px]";
          kind.style.color = "var(--muted)";
          kind.textContent = item.isCreate ? "new" : item.type;

          btn.appendChild(label);
          btn.appendChild(kind);

          btn.addEventListener("mousedown", (e) => {
            e.preventDefault();
            props.command(item);
          });

          popupEl?.appendChild(btn);
        });
      };

      const positionPopup = (props: SuggestionProps<SuggestionItem>) => {
        if (!popupEl) return;
        const rect = props.clientRect?.();
        if (!rect) return;
        popupEl.style.left = `${Math.min(rect.left, window.innerWidth - 260)}px`;
        popupEl.style.top = `${rect.bottom + 6}px`;
      };

      return [
        Suggestion<SuggestionItem>({
          editor: this.editor,
          pluginKey: new PluginKey(options.pluginKeyName),
          char: options.char,
          allowSpaces: false,
          items: ({ query }) => {
            const rawTrimmed = query.trim();
            const isGrowthSyntax =
              options.char === "#" && /^growth:/i.test(rawTrimmed);
            const cleanQuery = isGrowthSyntax
              ? rawTrimmed.replace(/^growth:/i, "").trim()
              : rawTrimmed;
            const q = cleanQuery.toLowerCase();

            const pool = options
              .getEntities()
              .filter((e) =>
                isGrowthSyntax
                  ? e.type === "trait"
                  : options.allowedTypes.includes(e.type)
              );

            const matches: SuggestionItem[] = pool
              .filter((e) => !q || e.name.toLowerCase().includes(q))
              .slice(0, 8)
              .map((e) => ({
                id: e.id,
                name: e.name,
                type: e.type,
              }));

            if (cleanQuery.length > 0) {
              const targetSlug = slugify(cleanQuery);
              const hasExact = pool.some((e) => e.slug === targetSlug);
              if (!hasExact) {
                matches.push({
                  id: null,
                  name: cleanQuery,
                  type: isGrowthSyntax ? "trait" : options.defaultCreateType,
                  isCreate: true,
                });
              }
            }

            return matches;
          },
          command: ({ editor, range, props: item }) => {
            const blockId = findBlockIdAtPos(editor, range.from);
            options.onSelectEntity({ editor, range, item, blockId });
            destroyPopup();
          },
          render: () => ({
            onStart: (props) => {
              selectedIndex = 0;
              currentProps = props;
              popupEl = document.createElement("div");
              popupEl.className = "fixed z-50 w-60 p-1.5";
              popupEl.style.backgroundColor = "var(--paper-2)";
              popupEl.style.borderRadius = "var(--radius)";
              popupEl.style.boxShadow = "var(--shadow-hover)";
              popupEl.style.border = "1px solid var(--rule)";
              document.body.appendChild(popupEl);
              renderList();
              positionPopup(props);
            },
            onUpdate: (props) => {
              currentProps = props;
              if (selectedIndex >= props.items.length) {
                selectedIndex = 0;
              }
              renderList();
              positionPopup(props);
            },
            onKeyDown: ({ event }) => {
              if (!currentProps) return false;
              const items = currentProps.items;
              if (event.key === "Escape") {
                destroyPopup();
                return true;
              }
              if (items.length === 0) return false;

              if (event.key === "ArrowDown") {
                event.preventDefault();
                selectedIndex = (selectedIndex + 1) % items.length;
                renderList();
                return true;
              }
              if (event.key === "ArrowUp") {
                event.preventDefault();
                selectedIndex =
                  (selectedIndex - 1 + items.length) % items.length;
                renderList();
                return true;
              }
              if (event.key === "Enter" || event.key === "Tab") {
                event.preventDefault();
                const picked = items[selectedIndex];
                if (picked) {
                  currentProps.command(picked);
                }
                return true;
              }
              return false;
            },
            onExit: () => {
              destroyPopup();
            },
          }),
        }),
      ];
    },
  });
}

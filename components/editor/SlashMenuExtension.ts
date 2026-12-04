"use client";

import { Extension, type Editor, type Range } from "@tiptap/core";
import Suggestion, { type SuggestionProps } from "@tiptap/suggestion";
import { PluginKey } from "@tiptap/pm/state";

export interface SlashMenuItem {
  id: "photo" | "quote" | "book" | "paragraph";
  label: string;
  hint: string;
}

const SLASH_ITEMS: SlashMenuItem[] = [
  { id: "photo", label: "Photo", hint: "Tape a photo into this page" },
  { id: "quote", label: "Quote", hint: "A passage worth keeping" },
  { id: "book", label: "Book", hint: "Link this block to a book" },
  { id: "paragraph", label: "Text", hint: "Plain journal paragraph" },
];

export function createSlashMenuExtension(options: {
  onSelectCommand: (params: {
    editor: Editor;
    range: Range;
    item: SlashMenuItem;
  }) => void;
}) {
  return Extension.create({
    name: "slashMenu",

    addProseMirrorPlugins() {
      let popupEl: HTMLDivElement | null = null;
      let selectedIndex = 0;
      let currentProps: SuggestionProps<SlashMenuItem> | null = null;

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
        popupEl.innerHTML = "";

        if (props.items.length === 0) {
          destroyPopup();
          return;
        }

        props.items.forEach((item, idx) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className =
            "flex w-full cursor-pointer flex-col px-3 py-1.5 text-left";
          btn.style.backgroundColor =
            idx === selectedIndex ? "var(--accent-soft)" : "transparent";
          btn.style.color = "var(--ink)";
          btn.style.borderRadius = "var(--radius)";

          const title = document.createElement("span");
          title.className = "text-[15px]";
          title.textContent = item.label;

          const hint = document.createElement("span");
          hint.className = "text-[12px]";
          hint.style.color = "var(--muted)";
          hint.textContent = item.hint;

          btn.appendChild(title);
          btn.appendChild(hint);

          btn.addEventListener("mousedown", (e) => {
            e.preventDefault();
            props.command(item);
          });

          popupEl?.appendChild(btn);
        });
      };

      const positionPopup = (props: SuggestionProps<SlashMenuItem>) => {
        if (!popupEl) return;
        const rect = props.clientRect?.();
        if (!rect) return;
        popupEl.style.left = `${Math.min(rect.left, window.innerWidth - 260)}px`;
        popupEl.style.top = `${rect.bottom + 6}px`;
      };

      return [
        Suggestion<SlashMenuItem>({
          editor: this.editor,
          pluginKey: new PluginKey("slashMenuSuggestion"),
          char: "/",
          allowSpaces: false,
          items: ({ query }) => {
            const q = query.trim().toLowerCase();
            return SLASH_ITEMS.filter(
              (item) =>
                !q ||
                item.label.toLowerCase().includes(q) ||
                item.hint.toLowerCase().includes(q)
            );
          },
          command: ({ editor, range, props: item }) => {
            options.onSelectCommand({ editor, range, item });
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
              if (selectedIndex >= props.items.length) selectedIndex = 0;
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
                if (picked) currentProps.command(picked);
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

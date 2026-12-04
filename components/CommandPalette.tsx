"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { searchJournalAction } from "@/lib/actions";
import type { Entity, SearchResults } from "@/lib/types";
import { formatDateHeader } from "@/lib/utils";

function getEntityHref(entity: Entity): string {
  switch (entity.type) {
    case "theme":
      return `/themes/${entity.slug}`;
    case "person":
      return `/people/${entity.id}`;
    case "book":
      return `/books/${entity.id}`;
    case "trait":
      return `/growth/${entity.slug}`;
    case "goal":
      return `/themes/${entity.slug}`;
    default:
      return `/themes/${entity.slug}`;
  }
}

interface PaletteRow {
  key: string;
  group: string;
  label: string;
  meta: string;
  href: string;
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults>({
    blocks: [],
    entities: [],
  });
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(0);
    setTimeout(() => inputRef.current?.focus(), 10);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      setLoading(true);
      searchJournalAction(query)
        .then((res) => {
          setResults(res);
          setActiveIndex(0);
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 180);

    return () => clearTimeout(timer);
  }, [open, query]);

  const rows = useMemo<PaletteRow[]>(() => {
    const out: PaletteRow[] = [];

    for (const b of results.blocks) {
      out.push({
        key: `block-${b.blockId}`,
        group: "Pages & moments",
        label: b.text || "(Photograph)",
        meta: formatDateHeader(b.entryDate).fullDate,
        href: `/journal/${b.entryDate}#${b.blockId}`,
      });
    }

    const groupLabels: Record<Entity["type"], string> = {
      theme: "Themes",
      person: "People",
      book: "Books",
      trait: "Growth",
      goal: "Goals",
    };

    for (const e of results.entities) {
      const prefix = e.type === "person" ? "@" : e.type === "theme" ? "#" : "";
      out.push({
        key: `entity-${e.id}`,
        group: groupLabels[e.type],
        label: `${prefix}${e.name}`,
        meta: e.type,
        href: getEntityHref(e),
      });
    }

    return out;
  }, [results]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown" && rows.length > 0) {
        e.preventDefault();
        setActiveIndex((i) => (i + 1) % rows.length);
      } else if (e.key === "ArrowUp" && rows.length > 0) {
        e.preventDefault();
        setActiveIndex((i) => (i - 1 + rows.length) % rows.length);
      } else if (e.key === "Enter" && rows[activeIndex]) {
        e.preventDefault();
        onClose();
        router.push(rows[activeIndex]!.href);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, rows, activeIndex, onClose, router]);

  if (!open) return null;

  const grouped = new Map<string, Array<PaletteRow & { flatIndex: number }>>();
  rows.forEach((row, idx) => {
    const list = grouped.get(row.group) ?? [];
    list.push({ ...row, flatIndex: idx });
    grouped.set(row.group, list);
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search your notebook"
      className="fixed inset-0 z-50 flex items-start justify-center pt-24"
      style={{ backgroundColor: "rgba(27, 31, 59, 0.36)" }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden"
        style={{
          backgroundColor: "var(--paper-2)",
          color: "var(--ink)",
          borderRadius: "var(--radius)",
          boxShadow: "var(--shadow-hover)",
          border: "1px solid var(--rule)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-3 px-4 py-3"
          style={{ borderBottom: "1px solid var(--rule)" }}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: "var(--muted)" }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, people, themes, books…"
            className="w-full bg-transparent text-[17px] outline-none"
            style={{ color: "var(--ink)" }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="cursor-pointer p-1 opacity-70 hover:opacity-100"
            style={{ color: "var(--muted)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-3">
          {loading && rows.length === 0 ? (
            <p className="m-0 px-3 py-4 text-[15px] italic" style={{ color: "var(--muted)" }}>
              Leafing through your pages…
            </p>
          ) : rows.length === 0 ? (
            <p className="m-0 px-3 py-4 text-[15px] italic" style={{ color: "var(--muted)" }}>
              Nothing matched that in your notebook yet.
            </p>
          ) : (
            <div className="flex flex-col gap-4">
              {Array.from(grouped.entries()).map(([groupName, groupRows]) => (
                <div key={groupName}>
                  <div
                    className="px-3 pb-1 text-[12px] tracking-wide uppercase"
                    style={{ color: "var(--muted)" }}
                  >
                    {groupName}
                  </div>
                  <div className="flex flex-col gap-0.5">
                    {groupRows.map((row) => {
                      const isActive = row.flatIndex === activeIndex;
                      return (
                        <button
                          key={row.key}
                          type="button"
                          onMouseEnter={() => setActiveIndex(row.flatIndex)}
                          onClick={() => {
                            onClose();
                            router.push(row.href);
                          }}
                          className="flex w-full cursor-pointer items-baseline justify-between gap-4 px-3 py-2 text-left"
                          style={{
                            backgroundColor: isActive
                              ? "var(--accent-soft)"
                              : "transparent",
                            color: "var(--ink)",
                            borderRadius: "var(--radius)",
                          }}
                        >
                          <span className="min-w-0 flex-1 truncate text-[16px]">
                            {row.label}
                          </span>
                          <span
                            className="font-handwritten shrink-0 text-[18px]"
                            style={{ color: "var(--muted)" }}
                          >
                            {row.meta}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

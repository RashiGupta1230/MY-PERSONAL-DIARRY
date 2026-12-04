"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Search } from "lucide-react";
import type { BookSummary, OpenLibraryCandidate } from "@/lib/types";
import {
  createOrUpdateBookAction,
  searchOpenLibraryAction,
} from "@/lib/actions";
import { BookCover } from "@/components/BookCover";
import { EmptyNote } from "@/components/EmptyNote";

function formatReadMonth(readDate?: string): string | null {
  if (!readDate) return null;
  const match = readDate.match(/^(\d{4})-(\d{2})/);
  if (!match) return readDate;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  return `read in ${new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt)}`;
}

export function Bookshelf({ books }: { books: BookSummary[] }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<OpenLibraryCandidate[]>([]);
  const [searching, setSearching] = useState(false);

  const [manualTitle, setManualTitle] = useState("");
  const [manualAuthor, setManualAuthor] = useState("");
  const [manualCover, setManualCover] = useState<string | null>(null);
  const [manualOlKey, setManualOlKey] = useState<string | null>(null);
  const [readDate, setReadDate] = useState("");
  const [isPending, startTransition] = useTransition();

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    try {
      const hits = await searchOpenLibraryAction(query);
      setResults(hits);
    } finally {
      setSearching(false);
    }
  };

  const handleSaveBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTitle.trim()) return;
    startTransition(async () => {
      await createOrUpdateBookAction({
        title: manualTitle,
        author: manualAuthor,
        cover_url: manualCover,
        open_library_key: manualOlKey,
        read_date: readDate,
      });
      setManualTitle("");
      setManualAuthor("");
      setManualCover(null);
      setManualOlKey(null);
      setReadDate("");
      setResults([]);
      setQuery("");
      setAdding(false);
      router.refresh();
    });
  };

  // Chunk into shelves of ~8 books
  const shelves: BookSummary[][] = [];
  for (let i = 0; i < books.length; i += 8) {
    shelves.push(books.slice(i, i + 8));
  }

  return (
    <div>
      <div className="mb-8 flex justify-end">
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-1.5 px-4 py-2 text-[15px] transition-opacity hover:opacity-90"
          style={{
            backgroundColor: "var(--accent)",
            color: "var(--paper-2)",
            borderRadius: "var(--radius)",
            boxShadow: "var(--shadow)",
          }}
        >
          <Plus className="h-4 w-4" />
          <span>Add a book</span>
        </button>
      </div>

      {adding ? (
        <div
          className="mb-10 p-6"
          style={{
            backgroundColor: "var(--paper-2)",
            borderRadius: "var(--radius)",
            boxShadow: "var(--shadow)",
          }}
        >
          <form onSubmit={handleSearch} className="mb-4 flex gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Open Library by title or author…"
              className="flex-1 px-3 py-1.5 text-[15px]"
              style={{
                backgroundColor: "var(--paper)",
                color: "var(--ink)",
                borderRadius: "var(--radius)",
                border: "1px solid var(--rule)",
              }}
            />
            <button
              type="submit"
              disabled={searching}
              className="inline-flex cursor-pointer items-center gap-1.5 px-4 py-1.5 text-[15px]"
              style={{
                backgroundColor: "var(--accent-soft)",
                color: "var(--ink)",
                borderRadius: "var(--radius)",
              }}
            >
              <Search className="h-4 w-4" />
              <span>{searching ? "Searching…" : "Find cover"}</span>
            </button>
          </form>

          {results.length > 0 ? (
            <div className="mb-5 grid grid-cols-3 gap-3">
              {results.map((hit) => (
                <button
                  key={`${hit.openLibraryKey}-${hit.title}`}
                  type="button"
                  onClick={() => {
                    setManualTitle(hit.title);
                    setManualAuthor(hit.author);
                    setManualCover(hit.coverUrl);
                    setManualOlKey(hit.openLibraryKey);
                  }}
                  className="flex cursor-pointer items-center gap-3 p-2 text-left transition-opacity hover:opacity-85"
                  style={{
                    backgroundColor: "var(--paper)",
                    borderRadius: "var(--radius)",
                    border:
                      manualOlKey === hit.openLibraryKey
                        ? "1px solid var(--accent)"
                        : "1px solid var(--rule)",
                  }}
                >
                  {hit.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={hit.coverUrl}
                      alt={hit.title}
                      className="h-14 w-10 shrink-0 rounded object-cover"
                    />
                  ) : (
                    <div
                      className="h-14 w-10 shrink-0 rounded"
                      style={{ backgroundColor: "var(--tag-book-bg)" }}
                    />
                  )}
                  <div className="min-w-0">
                    <div
                      className="truncate text-[14px]"
                      style={{ color: "var(--ink)" }}
                    >
                      {hit.title}
                    </div>
                    <div
                      className="truncate text-[12px]"
                      style={{ color: "var(--muted)" }}
                    >
                      {hit.author || "Unknown author"}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : null}

          <form onSubmit={handleSaveBook} className="grid grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
              placeholder="Book title"
              className="px-3 py-1.5 text-[15px]"
              style={{
                backgroundColor: "var(--paper)",
                color: "var(--ink)",
                borderRadius: "var(--radius)",
                border: "1px solid var(--rule)",
              }}
            />
            <input
              type="text"
              value={manualAuthor}
              onChange={(e) => setManualAuthor(e.target.value)}
              placeholder="Author"
              className="px-3 py-1.5 text-[15px]"
              style={{
                backgroundColor: "var(--paper)",
                color: "var(--ink)",
                borderRadius: "var(--radius)",
                border: "1px solid var(--rule)",
              }}
            />
            <input
              type="month"
              value={readDate}
              onChange={(e) => setReadDate(e.target.value)}
              aria-label="Month read"
              className="px-3 py-1.5 text-[15px]"
              style={{
                backgroundColor: "var(--paper)",
                color: "var(--ink)",
                borderRadius: "var(--radius)",
                border: "1px solid var(--rule)",
              }}
            />

            <div className="col-span-3 flex justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setAdding(false)}
                className="cursor-pointer text-[14px]"
                style={{ color: "var(--muted)" }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending || !manualTitle.trim()}
                className="cursor-pointer px-4 py-1.5 text-[15px]"
                style={{
                  backgroundColor: "var(--accent)",
                  color: "var(--paper-2)",
                  borderRadius: "var(--radius)",
                }}
              >
                {isPending ? "Shelving…" : "Place on shelf"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {books.length === 0 ? (
        <EmptyNote line="Your shelf is empty. Add a book above or tag a paragraph with /Book while writing." />
      ) : (
        <div className="flex flex-col gap-12">
          {shelves.map((row, shelfIdx) => (
            <section key={shelfIdx}>
              <div className="flex flex-wrap items-end gap-6 px-4">
                {row.map(({ entity, meta }) => (
                  <Link
                    key={entity.id}
                    href={`/books/${entity.id}`}
                    className="group flex w-28 flex-col items-center no-underline"
                  >
                    <BookCover entity={entity} meta={meta} />
                  </Link>
                ))}
              </div>

              {/* Wooden shelf plank */}
              <div
                aria-hidden="true"
                className="h-3.5 w-full"
                style={{
                  backgroundColor: "var(--shelf-wood)",
                  borderTop: "2px solid var(--shelf-lip)",
                  borderBottom: "4px solid var(--shelf-wood-dark)",
                  borderRadius: "2px",
                  boxShadow: "inset 0 2px 4px rgba(0, 0, 0, 0.14), var(--shadow)",
                }}
              />

              {/* Titles & read dates beneath shelf */}
              <div className="mt-3 flex flex-wrap gap-6 px-4">
                {row.map(({ entity, meta }) => {
                  const readLabel = formatReadMonth(meta.read_date);
                  return (
                    <Link
                      key={`label-${entity.id}`}
                      href={`/books/${entity.id}`}
                      className="w-28 text-center no-underline hover:underline"
                      style={{ color: "var(--ink)" }}
                    >
                      <div className="truncate text-[14px] leading-snug">
                        {entity.name}
                      </div>
                      {readLabel ? (
                        <div
                          className="font-handwritten text-[16px]"
                          style={{ color: "var(--muted)" }}
                        >
                          {readLabel}
                        </div>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

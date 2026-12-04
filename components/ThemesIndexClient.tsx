"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import type { ThemeSummary } from "@/lib/types";
import { createThemeAction } from "@/lib/actions";
import { PaperCard } from "@/components/PaperCard";
import { EmptyNote } from "@/components/EmptyNote";

export function ThemesIndexClient({
  themes,
}: {
  themes: ThemeSummary[];
}) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setError(null);
    startTransition(async () => {
      try {
        await createThemeAction(trimmed);
        setName("");
        setCreating(false);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not add theme.");
      }
    });
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-end">
        {creating ? (
          <form onSubmit={handleCreate} className="flex items-center gap-2">
            <input
              autoFocus
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Theme name (e.g. Solitude)"
              className="px-3 py-1.5 text-[15px]"
              style={{
                backgroundColor: "var(--paper-2)",
                color: "var(--ink)",
                borderRadius: "var(--radius)",
                border: "1px solid var(--rule)",
              }}
            />
            <button
              type="submit"
              disabled={isPending}
              className="cursor-pointer px-4 py-1.5 text-[15px] transition-opacity hover:opacity-90"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--paper-2)",
                borderRadius: "var(--radius)",
              }}
            >
              {isPending ? "Adding…" : "Add theme"}
            </button>
            <button
              type="button"
              onClick={() => {
                setCreating(false);
                setName("");
                setError(null);
              }}
              className="cursor-pointer px-2 py-1.5 text-[14px]"
              style={{ color: "var(--muted)" }}
            >
              Cancel
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 px-4 py-2 text-[15px] transition-opacity hover:opacity-90"
            style={{
              backgroundColor: "var(--accent)",
              color: "var(--paper-2)",
              borderRadius: "var(--radius)",
              boxShadow: "var(--shadow)",
            }}
          >
            <Plus className="h-4 w-4" />
            <span>New theme</span>
          </button>
        )}
      </div>

      {error ? (
        <p className="mb-4 text-[14px]" style={{ color: "var(--danger)" }}>
          {error}
        </p>
      ) : null}

      {themes.length === 0 ? (
        <EmptyNote line="No themes yet. Type #theme while writing or create your first one above." />
      ) : (
        <div className="grid grid-cols-3 gap-6">
          {themes.map(({ entity, momentCount, minYear, maxYear }) => {
            const spanLabel =
              minYear && maxYear
                ? minYear === maxYear
                  ? String(minYear)
                  : `${minYear} → ${maxYear}`
                : "Waiting for its first page";

            return (
              <Link
                key={entity.id}
                href={`/themes/${entity.slug}`}
                className="no-underline"
              >
                <PaperCard id={entity.id} className="h-full">
                  <h2
                    className="m-0 text-[24px] font-normal"
                    style={{ color: "var(--ink)" }}
                  >
                    {entity.name}
                  </h2>
                  <p
                    className="tabular-nums mt-2 mb-0 text-[15px]"
                    style={{ color: "var(--muted)" }}
                  >
                    {momentCount} {momentCount === 1 ? "moment" : "moments"} ·{" "}
                    {spanLabel}
                  </p>
                </PaperCard>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

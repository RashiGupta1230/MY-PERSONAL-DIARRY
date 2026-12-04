"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Merge, Scissors, Trash2 } from "lucide-react";
import { parseBulkNotes, type ImportDraft } from "@/lib/importParser";
import { bulkImportEntriesAction } from "@/lib/actions";
import { isValidDateString } from "@/lib/utils";
import { PaperCard } from "@/components/PaperCard";
import { EmptyNote } from "@/components/EmptyNote";

export function ImportWizard() {
  const router = useRouter();
  const [rawText, setRawText] = useState("");
  const [drafts, setDrafts] = useState<ImportDraft[]>([]);
  const [hasParsed, setHasParsed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleParse = () => {
    setError(null);
    const parsed = parseBulkNotes(rawText);
    setDrafts(parsed);
    setHasParsed(true);
  };

  const updateDraft = (id: string, patch: Partial<ImportDraft>) => {
    setDrafts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, ...patch } : d))
    );
  };

  const splitDraft = (idx: number) => {
    const target = drafts[idx];
    if (!target) return;
    const text = target.text.trim();
    const parts = text.split(/\n\s*\n+/);
    let firstHalf = "";
    let secondHalf = "";

    if (parts.length > 1) {
      firstHalf = parts[0]!.trim();
      secondHalf = parts.slice(1).join("\n\n").trim();
    } else {
      const lines = text.split("\n");
      if (lines.length > 1) {
        const mid = Math.ceil(lines.length / 2);
        firstHalf = lines.slice(0, mid).join("\n").trim();
        secondHalf = lines.slice(mid).join("\n").trim();
      } else {
        const mid = Math.ceil(text.length / 2);
        firstHalf = text.slice(0, mid).trim();
        secondHalf = text.slice(mid).trim();
      }
    }

    if (!secondHalf) return;

    const next = [...drafts];
    next.splice(
      idx,
      1,
      { id: target.id, date: target.date, text: firstHalf },
      { id: crypto.randomUUID(), date: "", text: secondHalf }
    );
    setDrafts(next);
  };

  const mergeWithNext = (idx: number) => {
    const first = drafts[idx];
    const second = drafts[idx + 1];
    if (!first || !second) return;
    const next = [...drafts];
    next.splice(idx, 2, {
      id: first.id,
      date: first.date || second.date,
      text: `${first.text.trim()}\n\n${second.text.trim()}`.trim(),
    });
    setDrafts(next);
  };

  const removeDraft = (id: string) => {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  };

  const readyDrafts = drafts.filter(
    (d) => isValidDateString(d.date) && d.text.trim().length > 0
  );
  const missingDateCount = drafts.filter(
    (d) => d.text.trim().length > 0 && !isValidDateString(d.date)
  ).length;

  const handleSaveAll = () => {
    if (missingDateCount > 0) {
      setError(
        `Please set a date for ${missingDateCount} remaining ${
          missingDateCount === 1 ? "page" : "pages"
        } before saving.`
      );
      return;
    }
    if (readyDrafts.length === 0) return;

    setError(null);
    startTransition(async () => {
      try {
        await bulkImportEntriesAction(
          readyDrafts.map((d) => ({ date: d.date, text: d.text }))
        );
        router.push("/journal");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save pages.");
      }
    });
  };

  return (
    <div className="flex flex-col gap-8">
      <div
        className="p-6"
        style={{
          backgroundColor: "var(--paper-2)",
          borderRadius: "var(--radius)",
          boxShadow: "var(--shadow)",
        }}
      >
        <textarea
          rows={10}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="Paste your old notes here. Lines starting with dates (like 2024-05-12 or 12 May 2024) will split automatically."
          className="w-full resize-y bg-transparent text-[17px] leading-relaxed outline-none"
          style={{ color: "var(--ink)" }}
        />

        <div className="mt-4 flex items-center justify-between">
          <span className="text-[14px]" style={{ color: "var(--muted)" }}>
            Nothing is saved until you press &ldquo;Add these pages.&rdquo;
          </span>
          <button
            type="button"
            onClick={handleParse}
            disabled={!rawText.trim()}
            className="cursor-pointer px-5 py-2 text-[16px] transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{
              backgroundColor: "var(--accent)",
              color: "var(--paper-2)",
              borderRadius: "var(--radius)",
              boxShadow: "var(--shadow)",
            }}
          >
            Split into pages
          </button>
        </div>
      </div>

      {hasParsed ? (
        drafts.length === 0 ? (
          <EmptyNote line="Nothing to split yet. Paste a few old notes above." />
        ) : (
          <div className="flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <p className="tabular-nums m-0 text-[16px]" style={{ color: "var(--muted)" }}>
                {drafts.length} draft {drafts.length === 1 ? "page" : "pages"}
                {missingDateCount > 0
                  ? ` · ${missingDateCount} needing a date`
                  : ""}
              </p>

              <button
                type="button"
                onClick={handleSaveAll}
                disabled={isPending || readyDrafts.length === 0}
                className="cursor-pointer px-5 py-2.5 text-[16px] transition-opacity hover:opacity-90 disabled:opacity-50"
                style={{
                  backgroundColor: "var(--accent)",
                  color: "var(--paper-2)",
                  borderRadius: "var(--radius)",
                  boxShadow: "var(--shadow)",
                }}
              >
                {isPending ? "Adding pages…" : "Add these pages"}
              </button>
            </div>

            {error ? (
              <p className="m-0 text-[15px]" style={{ color: "var(--danger)" }}>
                {error}
              </p>
            ) : null}

            {drafts.map((draft, idx) => {
              const dateValid = isValidDateString(draft.date);
              return (
                <PaperCard key={draft.id} id={draft.id} straight>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-[14px]">
                      <span style={{ color: "var(--muted)" }}>Date</span>
                      <input
                        type="date"
                        value={draft.date}
                        onChange={(e) =>
                          updateDraft(draft.id, { date: e.target.value })
                        }
                        className="px-2.5 py-1 text-[15px]"
                        style={{
                          backgroundColor: "var(--paper)",
                          color: "var(--ink)",
                          borderRadius: "var(--radius)",
                          border: dateValid
                            ? "1px solid var(--rule)"
                            : "1px solid var(--danger)",
                        }}
                      />
                    </label>

                    <div className="flex items-center gap-3 text-[13px]">
                      <button
                        type="button"
                        onClick={() => splitDraft(idx)}
                        className="inline-flex cursor-pointer items-center gap-1 hover:opacity-80"
                        style={{ color: "var(--muted)" }}
                      >
                        <Scissors className="h-3.5 w-3.5" />
                        <span>Split</span>
                      </button>

                      {idx < drafts.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => mergeWithNext(idx)}
                          className="inline-flex cursor-pointer items-center gap-1 hover:opacity-80"
                          style={{ color: "var(--muted)" }}
                        >
                          <Merge className="h-3.5 w-3.5" />
                          <span>Merge with next</span>
                        </button>
                      ) : null}

                      <button
                        type="button"
                        onClick={() => removeDraft(draft.id)}
                        aria-label="Remove draft"
                        className="inline-flex cursor-pointer items-center gap-1 hover:opacity-80"
                        style={{ color: "var(--danger)" }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={4}
                    value={draft.text}
                    onChange={(e) =>
                      updateDraft(draft.id, { text: e.target.value })
                    }
                    className="w-full resize-y bg-transparent text-[17px] leading-relaxed outline-none"
                    style={{ color: "var(--ink)" }}
                  />
                </PaperCard>
              );
            })}
          </div>
        )
      ) : null}
    </div>
  );
}

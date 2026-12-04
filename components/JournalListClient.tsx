"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, List } from "lucide-react";
import type { EntrySummary } from "@/lib/types";
import { PaperCard } from "@/components/PaperCard";
import { PaperTag } from "@/components/PaperTag";
import { TapedPhoto } from "@/components/TapedPhoto";
import { EmptyNote } from "@/components/EmptyNote";
import { formatDateHeader, getTodayDateString } from "@/lib/utils";

export function JournalListClient({ entries }: { entries: EntrySummary[] }) {
  const router = useRouter();
  const today = getTodayDateString();
  const [view, setView] = useState<"list" | "calendar">("list");
  const [pastDate, setPastDate] = useState("");
  const [showPastPicker, setShowPastPicker] = useState(false);

  const [todayY, todayM] = today.split("-").map(Number) as [number, number];
  const [calYear, setCalYear] = useState(todayY);
  const [calMonth, setCalMonth] = useState(todayM);

  const entriesByDate = useMemo(() => {
    const map = new Map<string, EntrySummary>();
    for (const e of entries) {
      map.set(e.date, e);
    }
    return map;
  }, [entries]);

  const groups = useMemo(() => {
    const map = new Map<string, EntrySummary[]>();
    for (const entry of entries) {
      const { monthYear } = formatDateHeader(entry.date);
      const list = map.get(monthYear) ?? [];
      list.push(entry);
      map.set(monthYear, list);
    }
    return map;
  }, [entries]);

  const shiftMonth = (delta: number) => {
    const dt = new Date(Date.UTC(calYear, calMonth - 1 + delta, 1));
    setCalYear(dt.getUTCFullYear());
    setCalMonth(dt.getUTCMonth() + 1);
  };

  const daysInMonth = new Date(Date.UTC(calYear, calMonth, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(calYear, calMonth - 1, 1)).getUTCDay();
  const monthLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(calYear, calMonth - 1, 1)));

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/journal/${today}`}
            className="px-5 py-2.5 text-[16px] no-underline transition-opacity hover:opacity-90"
            style={{
              backgroundColor: "var(--accent)",
              color: "var(--paper-2)",
              borderRadius: "var(--radius)",
              boxShadow: "var(--shadow)",
            }}
          >
            Write today&apos;s page
          </Link>

          {showPastPicker ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (pastDate) router.push(`/journal/${pastDate}`);
              }}
              className="flex items-center gap-2"
            >
              <input
                autoFocus
                type="date"
                value={pastDate}
                onChange={(e) => setPastDate(e.target.value)}
                className="px-2.5 py-1.5 text-[15px]"
                style={{
                  backgroundColor: "var(--paper-2)",
                  color: "var(--ink)",
                  borderRadius: "var(--radius)",
                  border: "1px solid var(--rule)",
                }}
              />
              <button
                type="submit"
                disabled={!pastDate}
                className="cursor-pointer px-3 py-1.5 text-[15px] disabled:opacity-50"
                style={{
                  backgroundColor: "var(--accent)",
                  color: "var(--paper-2)",
                  borderRadius: "var(--radius)",
                }}
              >
                Open
              </button>
              <button
                type="button"
                onClick={() => setShowPastPicker(false)}
                className="cursor-pointer text-[14px]"
                style={{ color: "var(--muted)" }}
              >
                Cancel
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setShowPastPicker(true)}
              className="cursor-pointer px-4 py-2 text-[15px] transition-opacity hover:opacity-80"
              style={{
                backgroundColor: "var(--paper-2)",
                color: "var(--ink)",
                borderRadius: "var(--radius)",
                boxShadow: "var(--shadow)",
              }}
            >
              Add past entry
            </button>
          )}

          <Link
            href="/import"
            className="px-3 py-2 text-[15px] no-underline hover:underline"
            style={{ color: "var(--muted)" }}
          >
            Import old notes
          </Link>

          <Link
            href="/review"
            className="px-3 py-2 text-[15px] no-underline hover:underline"
            style={{ color: "var(--muted)" }}
          >
            Review unrated
          </Link>
        </div>

        <div
          className="inline-flex p-1"
          style={{
            backgroundColor: "var(--paper-2)",
            borderRadius: "var(--radius)",
            boxShadow: "var(--shadow)",
          }}
        >
          <button
            type="button"
            onClick={() => setView("list")}
            aria-pressed={view === "list"}
            className="inline-flex cursor-pointer items-center gap-1.5 px-3 py-1 text-[14px]"
            style={{
              backgroundColor:
                view === "list" ? "var(--accent-soft)" : "transparent",
              color: view === "list" ? "var(--ink)" : "var(--muted)",
              borderRadius: "var(--radius)",
            }}
          >
            <List className="h-3.5 w-3.5" />
            <span>List</span>
          </button>
          <button
            type="button"
            onClick={() => setView("calendar")}
            aria-pressed={view === "calendar"}
            className="inline-flex cursor-pointer items-center gap-1.5 px-3 py-1 text-[14px]"
            style={{
              backgroundColor:
                view === "calendar" ? "var(--accent-soft)" : "transparent",
              color: view === "calendar" ? "var(--ink)" : "var(--muted)",
              borderRadius: "var(--radius)",
            }}
          >
            <CalendarIcon className="h-3.5 w-3.5" />
            <span>Calendar</span>
          </button>
        </div>
      </div>

      {view === "list" ? (
        entries.length === 0 ? (
          <EmptyNote
            line="Nothing here yet. Whatever happens today, it'll be waiting here next year."
            action={
              <Link
                href={`/journal/${today}`}
                className="text-[16px] underline underline-offset-4"
                style={{ color: "var(--accent)" }}
              >
                Open today&apos;s blank page →
              </Link>
            }
          />
        ) : (
          <div className="flex flex-col gap-10">
            {Array.from(groups.entries()).map(([monthYear, monthEntries]) => (
              <section key={monthYear}>
                <h2
                  className="font-handwritten m-0 mb-4 text-[28px] font-normal"
                  style={{ color: "var(--muted)" }}
                >
                  {monthYear}
                </h2>
                <div className="flex flex-col gap-4">
                  {monthEntries.map((entry) => {
                    const { weekday, fullDate } = formatDateHeader(entry.date);
                    return (
                      <PaperCard key={entry.id} id={entry.id}>
                        <div className="flex items-start justify-between gap-6">
                          <div className="min-w-0 flex-1">
                            <Link
                              href={`/journal/${entry.date}`}
                              className="no-underline hover:underline"
                              style={{ color: "var(--ink)" }}
                            >
                              <span className="font-handwritten text-[24px]">
                                {fullDate}
                              </span>
                              <span
                                className="ml-2 text-[14px]"
                                style={{ color: "var(--muted)" }}
                              >
                                {weekday}
                              </span>
                            </Link>

                            <p
                              className="mt-1 mb-0 truncate text-[17px]"
                              style={{ color: "var(--ink)" }}
                            >
                              {entry.firstLine || (
                                <span
                                  className="italic"
                                  style={{ color: "var(--muted)" }}
                                >
                                  {entry.thumbnail
                                    ? "A photographed moment"
                                    : "An untitled page"}
                                </span>
                              )}
                            </p>

                            {entry.tags.length > 0 ? (
                              <div className="mt-3 flex flex-wrap gap-2">
                                {entry.tags.map((tag) => (
                                  <PaperTag key={tag.id} entity={tag} />
                                ))}
                              </div>
                            ) : null}
                          </div>

                          <div className="flex shrink-0 items-center gap-4">
                            <span
                              className="tabular-nums text-[13px]"
                              style={{ color: "var(--muted)" }}
                            >
                              {entry.blockCount}{" "}
                              {entry.blockCount === 1 ? "block" : "blocks"}
                            </span>
                            {entry.thumbnail ? (
                              <Link href={`/journal/${entry.date}`}>
                                <TapedPhoto
                                  media={entry.thumbnail}
                                  className="w-20"
                                />
                              </Link>
                            ) : null}
                          </div>
                        </div>
                      </PaperCard>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )
      ) : (
        <div
          className="p-6"
          style={{
            backgroundColor: "var(--paper-2)",
            borderRadius: "var(--radius)",
            boxShadow: "var(--shadow)",
          }}
        >
          <div className="mb-6 flex items-center justify-between">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="cursor-pointer p-2 hover:opacity-75"
              style={{ color: "var(--muted)" }}
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <h2
              className="font-handwritten m-0 text-[32px] font-normal"
              style={{ color: "var(--ink)" }}
            >
              {monthLabel}
            </h2>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="cursor-pointer p-2 hover:opacity-75"
              style={{ color: "var(--muted)" }}
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          <div
            className="mb-2 grid grid-cols-7 gap-2 text-center text-[13px]"
            style={{ color: "var(--muted)" }}
          >
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`empty-${i}`} className="h-24" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const cellDate = `${calYear}-${String(calMonth).padStart(
                2,
                "0"
              )}-${String(day).padStart(2, "0")}`;
              const match = entriesByDate.get(cellDate);
              const isToday = cellDate === today;

              return (
                <Link
                  key={cellDate}
                  href={`/journal/${cellDate}`}
                  className="flex h-24 flex-col justify-between p-2 no-underline transition-transform duration-150 ease-out hover:-translate-y-0.5"
                  style={{
                    backgroundColor: match ? "var(--paper)" : "transparent",
                    border: isToday
                      ? "1px solid var(--accent)"
                      : "1px solid var(--rule)",
                    borderRadius: "var(--radius)",
                    color: "var(--ink)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="tabular-nums text-[13px]">{day}</span>
                    {match ? (
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: "var(--accent)" }}
                      />
                    ) : null}
                  </div>
                  {match?.firstLine ? (
                    <span
                      className="line-clamp-2 text-[12px] leading-snug"
                      style={{ color: "var(--muted)" }}
                    >
                      {match.firstLine}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

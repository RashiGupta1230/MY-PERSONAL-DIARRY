"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { formatDateHeader, shiftDateString } from "@/lib/utils";

interface DateNavigatorProps {
  date: string;
  entryDatesInMonth: string[];
}

export function DateNavigator({ date, entryDatesInMonth }: DateNavigatorProps) {
  const router = useRouter();
  const [pickerOpen, setPickerOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const { weekday, fullDate } = formatDateHeader(date);
  const prevDate = shiftDateString(date, -1);
  const nextDate = shiftDateString(date, 1);

  const [yearNum, monthNum] = date.split("-").map(Number) as [number, number];
  const [viewYear, setViewYear] = useState(yearNum);
  const [viewMonth, setViewMonth] = useState(monthNum);

  useEffect(() => {
    setViewYear(yearNum);
    setViewMonth(monthNum);
  }, [yearNum, monthNum]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if (e.key === "Escape" && pickerOpen) {
        setPickerOpen(false);
        return;
      }

      if (isEditable) return;

      if (e.key === "[") {
        e.preventDefault();
        router.push(`/journal/${prevDate}`);
      } else if (e.key === "]") {
        e.preventDefault();
        router.push(`/journal/${nextDate}`);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pickerOpen, prevDate, nextDate, router]);

  useEffect(() => {
    if (!pickerOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setPickerOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [pickerOpen]);

  const entrySet = new Set(entryDatesInMonth);
  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();
  const firstWeekday = new Date(
    Date.UTC(viewYear, viewMonth - 1, 1)
  ).getUTCDay();
  const viewMonthName = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(viewYear, viewMonth - 1, 1)));

  const shiftPickerMonth = (delta: number) => {
    const dt = new Date(Date.UTC(viewYear, viewMonth - 1 + delta, 1));
    setViewYear(dt.getUTCFullYear());
    setViewMonth(dt.getUTCMonth() + 1);
  };

  return (
    <div className="mb-8 flex items-end justify-between">
      <div>
        <div
          className="text-[14px] tracking-wide"
          style={{ color: "var(--muted)" }}
        >
          {weekday}
        </div>
        <h1
          className="font-handwritten m-0 text-[44px] font-normal leading-none"
          style={{ color: "var(--ink)" }}
        >
          {fullDate}
        </h1>
      </div>

      <div className="relative flex items-center gap-1" ref={popoverRef}>
        <button
          type="button"
          onClick={() => router.push(`/journal/${prevDate}`)}
          aria-label="Previous day"
          title="Previous day ([)"
          className="cursor-pointer p-2 transition-opacity hover:opacity-75"
          style={{ color: "var(--muted)" }}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setPickerOpen((v) => !v)}
          aria-label="Pick a date"
          aria-expanded={pickerOpen}
          className="inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-[14px] transition-opacity hover:opacity-80"
          style={{
            backgroundColor: "var(--paper-2)",
            color: "var(--muted)",
            borderRadius: "var(--radius)",
            boxShadow: "var(--shadow)",
          }}
        >
          <Calendar className="h-3.5 w-3.5" />
          <span>Calendar</span>
        </button>

        <button
          type="button"
          onClick={() => router.push(`/journal/${nextDate}`)}
          aria-label="Next day"
          title="Next day (])"
          className="cursor-pointer p-2 transition-opacity hover:opacity-75"
          style={{ color: "var(--muted)" }}
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        {pickerOpen ? (
          <div
            className="absolute top-full right-0 z-40 mt-2 w-72 p-4"
            style={{
              backgroundColor: "var(--paper-2)",
              borderRadius: "var(--radius)",
              boxShadow: "var(--shadow-hover)",
              border: "1px solid var(--rule)",
            }}
          >
            <div className="mb-3 flex items-center justify-between">
              <button
                type="button"
                onClick={() => shiftPickerMonth(-1)}
                aria-label="Previous month"
                className="cursor-pointer p-1 hover:opacity-75"
                style={{ color: "var(--muted)" }}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span
                className="font-handwritten text-[22px]"
                style={{ color: "var(--ink)" }}
              >
                {viewMonthName}
              </span>
              <button
                type="button"
                onClick={() => shiftPickerMonth(1)}
                aria-label="Next month"
                className="cursor-pointer p-1 hover:opacity-75"
                style={{ color: "var(--muted)" }}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div
              className="mb-1 grid grid-cols-7 text-center text-[11px]"
              style={{ color: "var(--muted)" }}
            >
              {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                <span key={i}>{d}</span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {Array.from({ length: firstWeekday }).map((_, i) => (
                <span key={`empty-${i}`} />
              ))}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const day = idx + 1;
                const cellDate = `${viewYear}-${String(viewMonth).padStart(
                  2,
                  "0"
                )}-${String(day).padStart(2, "0")}`;
                const isSelected = cellDate === date;
                const hasEntry = entrySet.has(cellDate);

                return (
                  <button
                    key={cellDate}
                    type="button"
                    onClick={() => {
                      setPickerOpen(false);
                      router.push(`/journal/${cellDate}`);
                    }}
                    className="tabular-nums relative flex h-8 cursor-pointer flex-col items-center justify-center text-[13px] transition-colors"
                    style={{
                      backgroundColor: isSelected
                        ? "var(--accent)"
                        : "transparent",
                      color: isSelected ? "var(--paper-2)" : "var(--ink)",
                      borderRadius: "var(--radius)",
                    }}
                  >
                    <span>{day}</span>
                    {hasEntry ? (
                      <span
                        className="absolute bottom-0.5 h-1 w-1 rounded-full"
                        style={{
                          backgroundColor: isSelected
                            ? "var(--paper-2)"
                            : "var(--accent)",
                        }}
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

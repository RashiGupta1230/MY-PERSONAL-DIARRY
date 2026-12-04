export interface ImportDraft {
  id: string;
  date: string; // YYYY-MM-DD or ""
  text: string;
}

const MONTH_MAP: Record<string, number> = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
};

function formatYmd(year: number, month: number, day: number): string | null {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function detectDateFromLine(rawLine: string): { date: string; remainder: string } | null {
  const line = rawLine.trim().replace(/^#+\s*/, "");
  if (!line || line.length > 80) return null;

  // 1. YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = line.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\s*[-:—–|]?\s*(.*))?$/);
  if (isoMatch) {
    const ymd = formatYmd(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      Number(isoMatch[3])
    );
    if (ymd) return { date: ymd, remainder: (isoMatch[4] ?? "").trim() };
  }

  // 2. DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = line.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s*[-:—–|]?\s*(.*))?$/);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    // Prefer DD/MM/YYYY unless second > 12 (MM/DD/YYYY)
    const ymd =
      second > 12
        ? formatYmd(year, first, second)
        : formatYmd(year, second, first);
    if (ymd) return { date: ymd, remainder: (dmyMatch[4] ?? "").trim() };
  }

  // Strip optional leading weekday: "Thursday, " or "Thu "
  const withoutWeekday = line.replace(
    /^(?:monday|mon|tuesday|tue|tues|wednesday|wed|thursday|thu|thur|thurs|friday|fri|saturday|sat|sunday|sun)[,\s]+/i,
    ""
  );

  // 3. "4 December 2026" or "4 Dec, 2026"
  const dayMonthYear = withoutWeekday.match(
    /^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)[,\s]+(\d{4})(?:\s*[-:—–|]?\s*(.*))?$/
  );
  if (dayMonthYear) {
    const monthNum = MONTH_MAP[(dayMonthYear[2] ?? "").toLowerCase()];
    if (monthNum) {
      const ymd = formatYmd(Number(dayMonthYear[3]), monthNum, Number(dayMonthYear[1]));
      if (ymd) return { date: ymd, remainder: (dayMonthYear[4] ?? "").trim() };
    }
  }

  // 4. "December 4, 2026" or "Dec 4 2026"
  const monthDayYear = withoutWeekday.match(
    /^([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?[,\s]+(\d{4})(?:\s*[-:—–|]?\s*(.*))?$/
  );
  if (monthDayYear) {
    const monthNum = MONTH_MAP[(monthDayYear[1] ?? "").toLowerCase()];
    if (monthNum) {
      const ymd = formatYmd(Number(monthDayYear[3]), monthNum, Number(monthDayYear[2]));
      if (ymd) return { date: ymd, remainder: (monthDayYear[4] ?? "").trim() };
    }
  }

  return null;
}

export function parseBulkNotes(rawText: string): ImportDraft[] {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const lines = normalized.split("\n");
  const drafts: ImportDraft[] = [];
  let currentDate = "";
  let currentLines: string[] = [];
  let detectedCount = 0;

  for (const line of lines) {
    const detected = detectDateFromLine(line);
    if (detected) {
      detectedCount++;
      const body = currentLines.join("\n").trim();
      if (body || currentDate) {
        drafts.push({
          id: crypto.randomUUID(),
          date: currentDate,
          text: body,
        });
      }
      currentDate = detected.date;
      currentLines = detected.remainder ? [detected.remainder] : [];
    } else {
      currentLines.push(line);
    }
  }

  const tail = currentLines.join("\n").trim();
  if (tail || currentDate) {
    drafts.push({
      id: crypto.randomUUID(),
      date: currentDate,
      text: tail,
    });
  }

  if (detectedCount > 0) {
    return drafts.filter((d) => d.text.trim().length > 0 || d.date.length > 0);
  }

  // No date-like lines detected: split on blank-line-separated chunks
  return normalized
    .split(/\n\s*\n+/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((text) => ({
      id: crypto.randomUUID(),
      date: "",
      text,
    }));
}

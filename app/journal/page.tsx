import Link from "next/link";
import { listEntries } from "@/lib/queries";
import { PageHeader } from "@/components/PageHeader";
import { PaperCard } from "@/components/PaperCard";
import { PaperTag } from "@/components/PaperTag";
import { EmptyNote } from "@/components/EmptyNote";
import { formatDateHeader, getTodayDateString } from "@/lib/utils";

export default async function JournalListPage() {
  const entries = await listEntries();
  const today = getTodayDateString();

  // Group entries by month-year
  const groups = new Map<string, typeof entries>();
  for (const entry of entries) {
    const { monthYear } = formatDateHeader(entry.date);
    const list = groups.get(monthYear) ?? [];
    list.push(entry);
    groups.set(monthYear, list);
  }

  return (
    <div>
      <div className="mb-8 flex items-end justify-between">
        <PageHeader
          title="Journal"
          subtitle="All the days you've set down on paper."
        />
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
      </div>

      {entries.length === 0 ? (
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
                                An untitled page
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

                        <span
                          className="tabular-nums shrink-0 text-[13px]"
                          style={{ color: "var(--muted)" }}
                        >
                          {entry.blockCount}{" "}
                          {entry.blockCount === 1 ? "block" : "blocks"}
                        </span>
                      </div>
                    </PaperCard>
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

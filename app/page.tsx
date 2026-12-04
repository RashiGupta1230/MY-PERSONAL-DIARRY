import Link from "next/link";
import { getHomeData } from "@/lib/queries";
import { formatDateHeader, getTodayDateString } from "@/lib/utils";
import { PaperCard } from "@/components/PaperCard";
import { PaperTag } from "@/components/PaperTag";
import { TapedPhoto } from "@/components/TapedPhoto";
import { Heatmap } from "@/components/Heatmap";
import { EmptyNote } from "@/components/EmptyNote";

export default async function HomePage() {
  const today = getTodayDateString();
  const data = await getHomeData(today);
  const { weekday, fullDate } = formatDateHeader(today);

  const jumpItems = [
    { label: "People", count: data.counts.people, href: "/people" },
    { label: "Books", count: data.counts.books, href: "/books" },
    { label: "Themes", count: data.counts.themes, href: "/themes" },
    { label: "Growth", count: data.counts.growth, href: "/growth" },
    { label: "Review", count: data.counts.unrated, href: "/review" },
  ];

  return (
    <div className="grid grid-cols-[2fr_1fr] items-start gap-8">
      {/* Left 2/3 column: Date header + On this day + Recent moments */}
      <div className="flex flex-col gap-10">
        {/* 1. Date header + Write/Continue button */}
        <section className="flex items-end justify-between gap-6">
          <div>
            <div
              className="text-[15px]"
              style={{ color: "var(--muted)" }}
            >
              {weekday}
            </div>
            <h1
              className="font-handwritten m-0 text-[48px] font-normal leading-none"
              style={{ color: "var(--ink)" }}
            >
              {fullDate}
            </h1>
          </div>

          <Link
            href={`/journal/${today}`}
            className="shrink-0 px-5 py-2.5 text-[16px] no-underline transition-opacity hover:opacity-90"
            style={{
              backgroundColor: "var(--accent)",
              color: "var(--paper-2)",
              borderRadius: "var(--radius)",
              boxShadow: "var(--shadow)",
            }}
          >
            {data.hasTodayContent
              ? "Continue today's page"
              : "Write today's page"}
          </Link>
        </section>

        {/* 2. On this day */}
        <section>
          <h2
            className="m-0 mb-4 text-[24px] font-normal"
            style={{ color: "var(--ink)" }}
          >
            On this day
          </h2>

          {data.onThisDay.length === 0 ? (
            <EmptyNote line="Nothing here yet. This is where today will show up next year." />
          ) : (
            <div className="flex flex-col gap-4">
              {data.onThisDay.map((m) => (
                <PaperCard key={m.blockId} id={m.blockId}>
                  <div className="flex items-start justify-between gap-6">
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex items-baseline justify-between gap-3">
                        <span
                          className="font-handwritten text-[26px]"
                          style={{ color: "var(--accent)" }}
                        >
                          {m.year}
                        </span>
                        <Link
                          href={`/journal/${m.entryDate}#${m.blockId}`}
                          className="text-[13px] underline underline-offset-4"
                          style={{ color: "var(--muted)" }}
                        >
                          read the whole page
                        </Link>
                      </div>

                      <p
                        className="m-0 line-clamp-3 text-[17px] leading-relaxed"
                        style={{ color: "var(--ink)" }}
                      >
                        {m.text || "(Photograph)"}
                      </p>

                      {m.tags.length > 0 ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {m.tags.map((tag) => (
                            <PaperTag key={tag.id} entity={tag} />
                          ))}
                        </div>
                      ) : null}
                    </div>

                    {m.media.length > 0 ? (
                      <Link href={`/journal/${m.entryDate}#${m.blockId}`}>
                        <TapedPhoto media={m.media[0]!} className="w-24" />
                      </Link>
                    ) : null}
                  </div>
                </PaperCard>
              ))}
            </div>
          )}
        </section>

        {/* 3. Recent moments */}
        <section>
          <h2
            className="m-0 mb-4 text-[24px] font-normal"
            style={{ color: "var(--ink)" }}
          >
            Recent moments
          </h2>

          {data.recentMoments.length === 0 ? (
            <EmptyNote line="Your recent moments will gather here once you start writing." />
          ) : (
            <div className="grid grid-cols-3 items-start gap-4">
              {data.recentMoments.map((m) => (
                <Link
                  key={m.blockId}
                  href={`/journal/${m.entryDate}#${m.blockId}`}
                  className="no-underline"
                >
                  <PaperCard id={`recent-${m.blockId}`} className="h-full p-5">
                    <div
                      className="font-handwritten mb-2 text-[22px]"
                      style={{ color: "var(--muted)" }}
                    >
                      {formatDateHeader(m.entryDate).fullDate}
                    </div>
                    <p
                      className="m-0 line-clamp-4 text-[16px] leading-relaxed"
                      style={{ color: "var(--ink)" }}
                    >
                      {m.text}
                    </p>
                  </PaperCard>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Right 1/3 column: Year at a glance + Jump to */}
      <div className="flex flex-col gap-8">
        {/* 4. Year at a glance heatmap */}
        <Heatmap days={data.heatmapDays} />

        {/* 5. Jump to tiles with counts */}
        <section
          className="p-5"
          style={{
            backgroundColor: "var(--paper-2)",
            borderRadius: "var(--radius)",
            boxShadow: "var(--shadow)",
          }}
        >
          <h2
            className="m-0 mb-4 text-[18px] font-normal"
            style={{ color: "var(--ink)" }}
          >
            Jump to
          </h2>

          <div className="flex flex-wrap gap-2.5">
            {jumpItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="inline-flex items-center gap-2 px-3 py-1.5 no-underline transition-transform duration-150 ease-out hover:-translate-y-0.5"
                style={{
                  backgroundColor: "var(--tag-bg)",
                  color: "var(--ink)",
                  borderRadius: "var(--radius)",
                  boxShadow: "var(--shadow)",
                }}
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: "var(--paper)" }}
                />
                <span className="font-handwritten text-[20px]">
                  {item.label}
                </span>
                <span
                  className="tabular-nums text-[13px]"
                  style={{ color: "var(--muted)" }}
                >
                  {item.count}
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

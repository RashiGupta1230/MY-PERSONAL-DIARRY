import Link from "next/link";
import { notFound } from "next/navigation";
import { getThemeTimeline } from "@/lib/queries";
import type { Sentiment } from "@/lib/types";
import { PageHeader } from "@/components/PageHeader";
import { ThemeFilters } from "@/components/ThemeFilters";
import { MomentCard } from "@/components/MomentCard";
import { EmptyNote } from "@/components/EmptyNote";
import { getTodayDateString } from "@/lib/utils";

export default async function ThemeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    from?: string;
    to?: string;
    sentiment?: string;
    tp?: string;
  }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;

  const minYearFilter = sp.from ? Number(sp.from) : undefined;
  const maxYearFilter = sp.to ? Number(sp.to) : undefined;
  const sentimentFilter =
    sp.sentiment &&
    ["good", "neutral", "hard", "conflict"].includes(sp.sentiment)
      ? (sp.sentiment as Sentiment)
      : undefined;
  const turningPointsOnly = sp.tp === "1";

  const { entity, moments, availableYears, totalCount, minYear, maxYear } =
    await getThemeTimeline(slug, {
      minYear: minYearFilter,
      maxYear: maxYearFilter,
      sentiment: sentimentFilter,
      turningPointsOnly,
    });

  if (!entity) {
    notFound();
  }

  const spanText =
    minYear && maxYear
      ? minYear === maxYear
        ? String(minYear)
        : `${minYear} → ${maxYear}`
      : "no pages yet";

  const subtitle = `${totalCount} ${
    totalCount === 1 ? "moment" : "moments"
  } · ${spanText}`;

  // Group filtered moments by year descending
  const byYear = new Map<number, typeof moments>();
  for (const m of moments) {
    const list = byYear.get(m.year) ?? [];
    list.push(m);
    byYear.set(m.year, list);
  }

  return (
    <div>
      <div className="mb-2">
        <Link
          href="/themes"
          className="text-[14px] no-underline hover:underline"
          style={{ color: "var(--muted)" }}
        >
          ← All themes
        </Link>
      </div>

      <PageHeader title={entity.name} subtitle={subtitle} />

      <ThemeFilters
        availableYears={availableYears}
        currentFrom={minYearFilter}
        currentTo={maxYearFilter}
        currentSentiment={sentimentFilter}
        turningPointsOnly={turningPointsOnly}
      />

      {moments.length === 0 ? (
        <EmptyNote
          line={
            totalCount === 0
              ? `You haven't written under #${entity.name} yet.`
              : "No moments match these filters."
          }
          action={
            <Link
              href={`/journal/${getTodayDateString()}`}
              className="text-[16px] underline underline-offset-4"
              style={{ color: "var(--accent)" }}
            >
              Write on today&apos;s page →
            </Link>
          }
        />
      ) : (
        <div className="flex flex-col gap-12">
          {Array.from(byYear.entries()).map(([year, yearMoments]) => (
            <section key={year}>
              <h2
                className="font-handwritten sticky top-0 z-10 m-0 mb-5 py-1 text-[38px] font-normal backdrop-blur-[2px]"
                style={{
                  color: "var(--accent)",
                  backgroundColor: "var(--paper)",
                }}
              >
                {year}
              </h2>
              <div className="grid grid-cols-2 items-start gap-6">
                {yearMoments.map((moment, idx) => (
                  <MomentCard
                    key={moment.blockId}
                    moment={moment}
                    currentThemeId={entity.id}
                    staggerOffset={idx % 2 === 1}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

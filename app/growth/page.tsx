import Link from "next/link";
import { listGrowthTraits } from "@/lib/queries";
import { PageHeader } from "@/components/PageHeader";
import { PaperCard } from "@/components/PaperCard";
import { RoughSparkline } from "@/components/RoughSparkline";
import { EmptyNote } from "@/components/EmptyNote";
import { getTodayDateString } from "@/lib/utils";

export default async function GrowthIndexPage() {
  const traits = await listGrowthTraits();

  return (
    <div>
      <PageHeader
        title="Growth"
        subtitle="Quiet shifts in how you meet the world."
      />

      {traits.length === 0 ? (
        <EmptyNote
          line="No traits tracked yet. Type #Growth:Patience on any paragraph as you write."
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
        <div className="grid grid-cols-2 gap-6">
          {traits.map(({ entity, points, firstValue, latestValue }) => {
            const summaryLine =
              firstValue !== null && latestValue !== null
                ? points.length === 1
                  ? `First noted at ${firstValue}.`
                  : `Started at ${firstValue}, now at ${latestValue}.`
                : "No moments yet.";

            return (
              <Link
                key={entity.id}
                href={`/growth/${entity.slug}`}
                className="no-underline"
              >
                <PaperCard
                  id={entity.id}
                  className="flex items-center justify-between gap-4"
                >
                  <div>
                    <h2
                      className="m-0 text-[26px] font-normal"
                      style={{ color: "var(--ink)" }}
                    >
                      {entity.name}
                    </h2>
                    <p
                      className="mt-1 mb-0 text-[15px]"
                      style={{ color: "var(--muted)" }}
                    >
                      {summaryLine}
                    </p>
                    <p
                      className="tabular-nums mt-2 mb-0 text-[13px]"
                      style={{ color: "var(--muted)" }}
                    >
                      {points.length}{" "}
                      {points.length === 1 ? "moment" : "moments"}
                    </p>
                  </div>

                  {points.length > 0 ? (
                    <RoughSparkline
                      values={points.map((p) => p.value)}
                      width={160}
                      height={46}
                      ariaLabel={`${entity.name} trend`}
                    />
                  ) : null}
                </PaperCard>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

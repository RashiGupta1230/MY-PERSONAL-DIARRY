import Link from "next/link";
import { listPeopleSummaries } from "@/lib/queries";
import { PageHeader } from "@/components/PageHeader";
import { PaperCard } from "@/components/PaperCard";
import { EmptyNote } from "@/components/EmptyNote";
import { getTodayDateString } from "@/lib/utils";

export default async function PeopleIndexPage() {
  const people = await listPeopleSummaries();

  return (
    <div>
      <PageHeader
        title="People"
        subtitle="The people woven through your pages."
      />

      {people.length === 0 ? (
        <EmptyNote
          line="You haven't tagged anyone yet. Type @name on any paragraph as you write."
          action={
            <Link
              href={`/journal/${getTodayDateString()}`}
              className="text-[16px] underline underline-offset-4"
              style={{ color: "var(--accent)" }}
            >
              Open today&apos;s page →
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-3 gap-6">
          {people.map(({ entity, avatarUrl, momentCount, currentStatus }) => (
            <Link
              key={entity.id}
              href={`/people/${entity.id}`}
              className="no-underline"
            >
              <PaperCard id={entity.id} className="flex h-full items-center gap-4">
                <div
                  className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full"
                  style={{
                    backgroundColor: "var(--tag-person-bg)",
                    color: "var(--ink)",
                  }}
                >
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={avatarUrl}
                      alt={entity.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-[22px]">
                      {entity.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <h2
                    className="m-0 truncate text-[22px] font-normal"
                    style={{ color: "var(--ink)" }}
                  >
                    {entity.name}
                  </h2>
                  <p
                    className="tabular-nums mt-0.5 mb-0 text-[14px]"
                    style={{ color: "var(--muted)" }}
                  >
                    {momentCount} {momentCount === 1 ? "moment" : "moments"}
                    {currentStatus ? ` · ${currentStatus}` : ""}
                  </p>
                </div>
              </PaperCard>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

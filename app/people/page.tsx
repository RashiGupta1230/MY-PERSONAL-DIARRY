import Link from "next/link";
import { listEntities } from "@/lib/queries";
import { PageHeader } from "@/components/PageHeader";
import { PaperTag } from "@/components/PaperTag";
import { EmptyNote } from "@/components/EmptyNote";
import { getTodayDateString } from "@/lib/utils";

export default async function PeopleIndexPage() {
  const people = await listEntities(["person"]);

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
        <div className="flex flex-wrap gap-3">
          {people.map((person) => (
            <PaperTag key={person.id} entity={person} />
          ))}
        </div>
      )}
    </div>
  );
}

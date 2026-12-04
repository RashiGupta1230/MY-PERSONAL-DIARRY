import { listEntries } from "@/lib/queries";
import { PageHeader } from "@/components/PageHeader";
import { JournalListClient } from "@/components/JournalListClient";

export default async function JournalListPage() {
  const entries = await listEntries();

  return (
    <div>
      <PageHeader
        title="Journal"
        subtitle="All the days you've set down on paper."
      />
      <JournalListClient entries={entries} />
    </div>
  );
}

import { notFound } from "next/navigation";
import {
  getEntryWithBlocks,
  listEntities,
  listEntryDatesInMonth,
} from "@/lib/queries";
import { isValidDateString } from "@/lib/utils";
import { DateNavigator } from "@/components/DateNavigator";
import { EntryEditor } from "@/components/EntryEditor";

export default async function JournalEntryPage({
  params,
}: {
  params: Promise<{ date: string }>;
}) {
  const { date } = await params;

  if (!isValidDateString(date)) {
    notFound();
  }

  const [yearNum, monthNum] = date.split("-").map(Number) as [number, number];

  const [{ blocks }, entities, entryDatesInMonth] = await Promise.all([
    getEntryWithBlocks(date),
    listEntities(["theme", "person", "book", "trait", "goal"]),
    listEntryDatesInMonth(yearNum, monthNum),
  ]);

  return (
    <div className="mx-auto max-w-[900px]">
      <DateNavigator date={date} entryDatesInMonth={entryDatesInMonth} />
      <EntryEditor
        key={date}
        date={date}
        initialBlocks={blocks}
        initialEntities={entities}
      />
    </div>
  );
}

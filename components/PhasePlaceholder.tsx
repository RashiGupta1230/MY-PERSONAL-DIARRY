import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { EmptyNote } from "@/components/EmptyNote";
import { getTodayDateString } from "@/lib/utils";

export default function JournalLoadingOrPlaceholder({
  title,
  subtitle,
  message,
}: {
  title: string;
  subtitle: string;
  message: string;
}) {
  const today = getTodayDateString();
  return (
    <div>
      <PageHeader title={title} subtitle={subtitle} />
      <EmptyNote
        line={message}
        action={
          <Link
            href={`/journal/${today}`}
            className="text-[16px] underline underline-offset-4"
            style={{ color: "var(--accent)" }}
          >
            Return to today&apos;s page →
          </Link>
        }
      />
    </div>
  );
}

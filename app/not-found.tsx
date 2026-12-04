import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { EmptyNote } from "@/components/EmptyNote";
import { getTodayDateString } from "@/lib/utils";

export default function NotFoundPage() {
  return (
    <div>
      <PageHeader
        title="Missing page"
        subtitle="Nothing has been written here."
      />
      <EmptyNote
        line="This page isn't in your notebook yet."
        action={
          <Link
            href={`/journal/${getTodayDateString()}`}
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

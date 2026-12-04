import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { ImportWizard } from "@/components/ImportWizard";

export default function ImportPage() {
  return (
    <div>
      <div className="mb-2">
        <Link
          href="/journal"
          className="text-[14px] no-underline hover:underline"
          style={{ color: "var(--muted)" }}
        >
          ← Back to Journal
        </Link>
      </div>
      <PageHeader
        title="Bring in old notes"
        subtitle="Paste entries from earlier years and place each one on its date."
      />
      <ImportWizard />
    </div>
  );
}

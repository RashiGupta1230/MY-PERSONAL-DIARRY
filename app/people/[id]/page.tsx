import Link from "next/link";
import { notFound } from "next/navigation";
import { getPersonDetail } from "@/lib/queries";
import { PersonProfileClient } from "@/components/PersonProfileClient";

export default async function PersonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getPersonDetail(id);

  if (!detail) {
    notFound();
  }

  return (
    <div>
      <div className="mb-4">
        <Link
          href="/people"
          className="text-[14px] no-underline hover:underline"
          style={{ color: "var(--muted)" }}
        >
          ← All people
        </Link>
      </div>

      <PersonProfileClient detail={detail} />
    </div>
  );
}

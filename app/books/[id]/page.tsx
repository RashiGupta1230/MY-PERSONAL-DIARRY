import Link from "next/link";
import { notFound } from "next/navigation";
import { getBookDetail } from "@/lib/queries";
import { BookDetailClient } from "@/components/BookDetailClient";

export default async function BookDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getBookDetail(id);

  if (!detail) {
    notFound();
  }

  return (
    <div>
      <div className="mb-4">
        <Link
          href="/books"
          className="text-[14px] no-underline hover:underline"
          style={{ color: "var(--muted)" }}
        >
          ← Back to bookshelf
        </Link>
      </div>
      <BookDetailClient detail={detail} />
    </div>
  );
}

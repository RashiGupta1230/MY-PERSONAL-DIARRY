import Link from "next/link";
import { notFound } from "next/navigation";
import { getEntityById, getEntityPhotos } from "@/lib/queries";
import { PageHeader } from "@/components/PageHeader";
import { PhotoGrid } from "@/components/PhotoGrid";

export default async function PersonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [person, photos] = await Promise.all([
    getEntityById(id),
    getEntityPhotos(id),
  ]);

  if (!person || person.type !== "person") {
    notFound();
  }

  return (
    <div>
      <div className="mb-2">
        <Link
          href="/people"
          className="text-[14px] no-underline hover:underline"
          style={{ color: "var(--muted)" }}
        >
          ← All people
        </Link>
      </div>

      <PageHeader
        title={person.name}
        subtitle="Photographs shared under this name. Stats and relationship timeline arrive in Phase 3."
      />

      <PhotoGrid
        items={photos}
        emptyLine={`You haven't taped any photos under @${person.name} yet.`}
      />
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { getGrowthTraitDetail } from "@/lib/queries";
import { PageHeader } from "@/components/PageHeader";
import { GrowthDetailClient } from "@/components/GrowthDetailClient";

export default async function GrowthDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const detail = await getGrowthTraitDetail(slug);

  if (!detail) {
    notFound();
  }

  const subtitle =
    detail.firstValue !== null && detail.latestValue !== null
      ? detail.points.length === 1
        ? `First noted at ${detail.firstValue}.`
        : `Started at ${detail.firstValue}, now at ${detail.latestValue}.`
      : "No moments logged yet.";

  return (
    <div>
      <div className="mb-2">
        <Link
          href="/growth"
          className="text-[14px] no-underline hover:underline"
          style={{ color: "var(--muted)" }}
        >
          ← All growth traits
        </Link>
      </div>

      <PageHeader title={detail.entity.name} subtitle={subtitle} />
      <GrowthDetailClient detail={detail} />
    </div>
  );
}

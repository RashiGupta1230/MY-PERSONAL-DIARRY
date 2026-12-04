import PhasePlaceholder from "@/components/PhasePlaceholder";

export default async function GrowthDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <PhasePlaceholder
      title={slug}
      subtitle="Trait growth over time."
      message="Hand-drawn trait charts open in Phase 4."
    />
  );
}

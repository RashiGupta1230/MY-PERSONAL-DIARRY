import PhasePlaceholder from "@/components/PhasePlaceholder";

export default async function ThemeDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <PhasePlaceholder
      title={`#${slug}`}
      subtitle="Theme timeline."
      message="The year-by-year timeline for this theme opens in Phase 2."
    />
  );
}

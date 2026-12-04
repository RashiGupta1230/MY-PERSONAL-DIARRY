import { listThemeSummaries } from "@/lib/queries";
import { PageHeader } from "@/components/PageHeader";
import { ThemesIndexClient } from "@/components/ThemesIndexClient";

export default async function ThemesIndexPage() {
  const themes = await listThemeSummaries();

  return (
    <div>
      <PageHeader
        title="Themes"
        subtitle="The recurring threads across your years."
      />
      <ThemesIndexClient themes={themes} />
    </div>
  );
}

import { getCurrentUser, listThemeSummaries } from "@/lib/queries";
import { PageHeader } from "@/components/PageHeader";
import { SettingsClient } from "@/components/SettingsClient";

export default async function SettingsPage() {
  const [user, themes] = await Promise.all([
    getCurrentUser(),
    listThemeSummaries(),
  ]);

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle="Backups, paper tone, themes, and your account."
      />
      <SettingsClient email={user?.email ?? ""} themes={themes} />
    </div>
  );
}

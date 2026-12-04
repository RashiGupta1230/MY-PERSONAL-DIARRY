import Link from "next/link";
import { getBlockRipple, listTurningPoints } from "@/lib/queries";
import { NightSection } from "@/components/NightSection";
import { TurningPointsClient } from "@/components/TurningPointsClient";

export default async function TurningPointsPage() {
  const items = await listTurningPoints();
  const initialRipple =
    items.length > 0 ? await getBlockRipple(items[0]!.blockId) : null;

  const heading =
    items.length === 0
      ? "Moments that changed everything."
      : items.length === 1
      ? "1 moment changed everything."
      : `${items.length} moments changed everything.`;

  return (
    <NightSection>
      <header className="mb-10 flex items-end justify-between gap-6">
        <div>
          <h1 className="m-0 text-[54px] font-normal leading-tight">
            {heading}
          </h1>
          <p
            className="mt-2 mb-0 text-[17px]"
            style={{ color: "var(--night-muted)" }}
          >
            Moments marked 8 or higher, and the ripples they sent forward.
          </p>
        </div>

        <Link
          href="/review"
          className="shrink-0 px-4 py-2 text-[14px] no-underline transition-opacity hover:opacity-85"
          style={{
            backgroundColor: "var(--night-surface)",
            color: "var(--night-ink)",
            borderRadius: "var(--radius)",
            border: "1px solid var(--night-rule)",
          }}
        >
          Review unrated pages
        </Link>
      </header>

      <TurningPointsClient items={items} initialRipple={initialRipple} />
    </NightSection>
  );
}

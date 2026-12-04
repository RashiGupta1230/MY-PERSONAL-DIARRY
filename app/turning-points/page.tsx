import PhasePlaceholder from "@/components/PhasePlaceholder";

export default function TurningPointsPage() {
  return (
    <div
      className="-mx-12 -my-12 min-h-[calc(100vh-56px)] px-12 py-12"
      style={{ backgroundColor: "var(--night)", color: "var(--night-ink)" }}
    >
      <div className="mx-auto max-w-[1100px]">
        <h1 className="m-0 text-[48px] font-normal">Turning Points</h1>
        <p className="mt-2 text-[18px] opacity-80">
          This quiet night room opens in Phase 4.
        </p>
      </div>
    </div>
  );
}

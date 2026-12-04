import { getDeterministicTilt } from "@/lib/utils";

export function StatSlip({
  id,
  value,
  label,
}: {
  id: string;
  value: number;
  label: string;
}) {
  return (
    <div
      className="px-5 py-4"
      style={{
        backgroundColor: "var(--paper-2)",
        borderRadius: "var(--radius)",
        boxShadow: "var(--shadow)",
        transform: getDeterministicTilt(id),
      }}
    >
      <div
        className="tabular-nums text-[30px] font-normal leading-none"
        style={{ color: "var(--ink)" }}
      >
        {value}
      </div>
      <div className="mt-1.5 text-[14px]" style={{ color: "var(--muted)" }}>
        {label}
      </div>
    </div>
  );
}

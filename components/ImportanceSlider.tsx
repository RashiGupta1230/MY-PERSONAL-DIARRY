"use client";

export function ImportanceSlider({
  value,
  onChange,
  compact = false,
}: {
  value: number | null;
  onChange: (next: number | null) => void;
  compact?: boolean;
}) {
  const display = value ?? 5;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-[12px]">
        <span style={{ color: "var(--muted)" }}>
          {value !== null ? (
            <span className="tabular-nums" style={{ color: "var(--ink)" }}>
              {value} / 10{value >= 8 ? " · Turning point" : ""}
            </span>
          ) : (
            "Unrated"
          )}
        </span>
        {value !== null ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="cursor-pointer text-[11px] underline underline-offset-2"
            style={{ color: "var(--muted)" }}
          >
            Clear
          </button>
        ) : null}
      </div>

      <input
        type="range"
        min={1}
        max={10}
        value={display}
        aria-label="Importance (1 to 10)"
        onChange={(e) => onChange(Number(e.target.value))}
        className={`w-full cursor-pointer accent-[var(--accent)] ${
          compact ? "h-1.5" : "h-2"
        }`}
      />
    </div>
  );
}

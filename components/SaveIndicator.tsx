"use client";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

interface SaveIndicatorProps {
  status: SaveStatus;
}

export function SaveIndicator({ status }: SaveIndicatorProps) {
  let label = "Saved.";
  if (status === "saving") label = "Writing it down…";
  if (status === "error") label = "Kept in local draft. Retrying…";
  if (status === "idle") label = "";

  return (
    <div
      aria-live="polite"
      className="min-h-[24px] text-[14px] italic transition-opacity duration-200"
      style={{ color: status === "error" ? "var(--danger)" : "var(--muted)" }}
    >
      {label}
    </div>
  );
}

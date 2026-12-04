"use client";

import { useEffect } from "react";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Tear it out",
  cancelLabel = "Keep it",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-6"
      style={{ backgroundColor: "rgba(27, 31, 59, 0.32)" }}
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm p-6"
        style={{
          backgroundColor: "var(--paper-2)",
          color: "var(--ink)",
          borderRadius: "var(--radius)",
          boxShadow: "var(--shadow-hover)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          id="confirm-dialog-title"
          className="m-0 text-[22px] font-normal leading-snug"
        >
          {title}
        </h2>
        {description ? (
          <p className="mt-2 mb-0 text-[15px]" style={{ color: "var(--muted)" }}>
            {description}
          </p>
        ) : null}
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer px-4 py-1.5 text-[15px] transition-opacity hover:opacity-80"
            style={{
              backgroundColor: "transparent",
              color: "var(--muted)",
              borderRadius: "var(--radius)",
            }}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="cursor-pointer px-4 py-1.5 text-[15px] transition-opacity hover:opacity-90"
            style={{
              backgroundColor: "var(--danger)",
              color: "var(--paper-2)",
              borderRadius: "var(--radius)",
              boxShadow: "var(--shadow)",
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

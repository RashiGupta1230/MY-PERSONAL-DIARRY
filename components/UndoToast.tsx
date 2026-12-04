"use client";

interface UndoToastProps {
  open: boolean;
  message: string;
  onUndo: () => void;
  onDismiss: () => void;
}

export function UndoToast({ open, message, onUndo, onDismiss }: UndoToastProps) {
  if (!open) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 right-6 z-40 flex items-center gap-4 px-4 py-3"
      style={{
        backgroundColor: "var(--paper-2)",
        color: "var(--ink)",
        borderRadius: "var(--radius)",
        boxShadow: "var(--shadow-hover)",
      }}
    >
      <span className="text-[15px]">{message}</span>
      <button
        type="button"
        onClick={onUndo}
        className="cursor-pointer text-[15px] font-medium underline underline-offset-4 transition-opacity hover:opacity-80"
        style={{ color: "var(--accent)" }}
      >
        Undo
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="cursor-pointer text-[13px] opacity-60 hover:opacity-100"
        style={{ color: "var(--muted)" }}
      >
        Close
      </button>
    </div>
  );
}

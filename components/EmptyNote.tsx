import type { ReactNode } from "react";

interface EmptyNoteProps {
  line: string;
  action?: ReactNode;
}

export function EmptyNote({ line, action }: EmptyNoteProps) {
  return (
    <div
      className="flex flex-col items-start gap-4 px-6 py-8"
      style={{
        backgroundColor: "var(--paper-2)",
        borderRadius: "var(--radius)",
        boxShadow: "var(--shadow)",
      }}
    >
      <p
        className="m-0 text-[18px] italic"
        style={{ color: "var(--muted)" }}
      >
        {line}
      </p>
      {action ? <div>{action}</div> : null}
    </div>
  );
}

import type { ReactNode } from "react";

export function NightSection({ children }: { children: ReactNode }) {
  return (
    <div
      className="relative left-1/2 -my-12 min-h-[calc(100vh-56px)] w-screen -translate-x-1/2 px-12 py-12"
      style={{
        backgroundColor: "var(--night)",
        color: "var(--night-ink)",
      }}
    >
      <div className="mx-auto max-w-[1100px]">{children}</div>
    </div>
  );
}

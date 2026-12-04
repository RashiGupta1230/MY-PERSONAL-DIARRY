import type { CSSProperties, ReactNode } from "react";
import { getDeterministicTilt } from "@/lib/utils";

interface PaperCardProps {
  id: string;
  children: ReactNode;
  straight?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function PaperCard({
  id,
  children,
  straight = false,
  className = "",
  style,
}: PaperCardProps) {
  return (
    <div
      className={`paper-card p-6 ${className}`}
      style={{
        transform: straight ? "rotate(0deg)" : getDeterministicTilt(id),
        ...style,
      }}
    >
      {children}
    </div>
  );
}

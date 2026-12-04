export function Skeleton({ className = "h-24 w-full" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse ${className}`}
      style={{
        backgroundColor: "var(--paper-2)",
        borderRadius: "var(--radius)",
      }}
    />
  );
}

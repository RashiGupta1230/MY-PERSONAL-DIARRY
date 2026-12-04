export function PaperClip({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 28 48"
      fill="none"
      className={`pointer-events-none h-9 w-5 ${className}`}
      style={{ color: "var(--muted)" }}
    >
      <path
        d="M9 14V34C9 38.4 12.6 42 17 42C21.4 42 25 38.4 25 34V11C25 6.0 21.0 2 16 2C11.0 2 7 6.0 7 11V31C7 33.8 9.2 36 12 36C14.8 36 17 33.8 17 31V13"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

import type { BookMeta, Entity } from "@/lib/types";
import { hashString } from "@/lib/utils";

export function BookCover({
  entity,
  meta,
  size = "shelf",
}: {
  entity: Entity;
  meta: BookMeta;
  size?: "shelf" | "large";
}) {
  const h = hashString(entity.id);
  const heightPx = size === "large" ? 228 : 156 + (h % 24);
  const widthPx = size === "large" ? 152 : Math.round((heightPx * 2) / 3);
  const tiltDeg = size === "large" ? 0 : (((h % 5) - 2) * 0.55).toFixed(2);

  return (
    <div
      className="relative shrink-0 overflow-hidden transition-transform duration-200 ease-out group-hover:-translate-y-1.5"
      style={{
        width: `${widthPx}px`,
        height: `${heightPx}px`,
        backgroundColor: "var(--tag-book-bg)",
        borderRadius: "3px var(--radius) var(--radius) 3px",
        boxShadow: "var(--shadow)",
        transform: `rotate(${tiltDeg}deg)`,
        borderLeft: "3px solid var(--shelf-wood-dark)",
      }}
    >
      {meta.cover_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={meta.cover_url}
          alt={entity.name}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full flex-col justify-between p-3">
          <span
            className="text-[14px] leading-snug font-medium"
            style={{ color: "var(--ink)" }}
          >
            {entity.name}
          </span>
          {meta.author ? (
            <span className="text-[11px]" style={{ color: "var(--muted)" }}>
              {meta.author}
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import type { MediaItem } from "@/lib/types";
import { getDeterministicTilt } from "@/lib/utils";

interface TapedPhotoProps {
  media: Partial<MediaItem> & { id: string };
  previewUrl?: string;
  uploading?: boolean;
  editableCaption?: boolean;
  captionValue?: string;
  onCaptionCommit?: (caption: string) => void;
  onClick?: () => void;
  className?: string;
}

export function TapedPhoto({
  media,
  previewUrl,
  uploading = false,
  editableCaption = false,
  captionValue,
  onCaptionCommit,
  onClick,
  className = "",
}: TapedPhotoProps) {
  const [loaded, setLoaded] = useState(false);
  const [captionDraft, setCaptionDraft] = useState(
    captionValue ?? media.caption ?? ""
  );

  const src = media.signedUrl ?? previewUrl;
  const altText =
    media.alt || captionDraft || media.caption || "Journal photograph";

  return (
    <figure
      className={`relative m-0 inline-block p-2 transition-transform duration-200 ease-out hover:-translate-y-0.5 ${className}`}
      style={{
        backgroundColor: "var(--paper-2)",
        borderRadius: "var(--radius)",
        boxShadow: "var(--shadow)",
        transform: getDeterministicTilt(media.id),
      }}
    >
      {/* Top-left tape */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 left-3 z-10 h-4 w-10"
        style={{
          backgroundColor: "var(--tape)",
          transform: "rotate(-4deg)",
        }}
      />
      {/* Top-right tape */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 right-3 z-10 h-4 w-10"
        style={{
          backgroundColor: "var(--tape)",
          transform: "rotate(4deg)",
        }}
      />

      <div
        className="relative overflow-hidden"
        style={{
          backgroundColor: "var(--paper)",
          borderRadius: "calc(var(--radius) - 2px)",
        }}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={altText}
            loading="lazy"
            onLoad={() => setLoaded(true)}
            onClick={onClick}
            className={`block max-h-[420px] w-full object-cover transition-all duration-200 ease-out ${
              onClick ? "cursor-zoom-in" : ""
            } ${loaded && !uploading ? "opacity-100 blur-0" : "opacity-60 blur-sm"}`}
          />
        ) : (
          <div className="flex h-44 w-64 items-center justify-center text-[14px] italic" style={{ color: "var(--muted)" }}>
            Developing photograph…
          </div>
        )}

        {uploading ? (
          <div
            className="absolute inset-0 flex items-center justify-center text-[14px] italic"
            style={{
              backgroundColor: "rgba(246, 240, 228, 0.45)",
              color: "var(--ink)",
            }}
          >
            Taping photo in…
          </div>
        ) : null}
      </div>

      {editableCaption ? (
        <figcaption className="mt-2 px-1">
          <input
            type="text"
            value={captionDraft}
            onChange={(e) => setCaptionDraft(e.target.value)}
            onBlur={() => {
              if (onCaptionCommit) onCaptionCommit(captionDraft);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.currentTarget.blur();
              }
            }}
            placeholder="Write a small caption…"
            className="font-handwritten w-full bg-transparent text-center text-[19px] outline-none"
            style={{ color: "var(--ink)" }}
          />
        </figcaption>
      ) : captionDraft ? (
        <figcaption
          className="font-handwritten mt-2 px-1 text-center text-[19px]"
          style={{ color: "var(--ink)" }}
        >
          {captionDraft}
        </figcaption>
      ) : null}
    </figure>
  );
}

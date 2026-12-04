"use client";

import Link from "next/link";
import { X } from "lucide-react";
import type { Entity } from "@/lib/types";
import { getDeterministicTilt } from "@/lib/utils";

function getEntityHref(entity: Entity): string {
  switch (entity.type) {
    case "theme":
      return `/themes/${entity.slug}`;
    case "person":
      return `/people/${entity.id}`;
    case "book":
      return `/books/${entity.id}`;
    case "trait":
      return `/growth/${entity.slug}`;
    case "goal":
      return `/themes/${entity.slug}`;
    default:
      return `/themes/${entity.slug}`;
  }
}

interface PaperTagProps {
  entity: Entity;
  onRemove?: (entityId: string) => void;
  prefix?: string;
}

export function PaperTag({ entity, onRemove, prefix }: PaperTagProps) {
  const isPerson = entity.type === "person";
  const isBook = entity.type === "book";
  const labelPrefix =
    prefix !== undefined ? prefix : isPerson ? "@" : isBook ? "" : "#";

  const bg = isPerson
    ? "var(--tag-person-bg)"
    : isBook
    ? "var(--tag-book-bg)"
    : "var(--tag-bg)";

  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[17px] leading-tight transition-transform duration-150 ease-out hover:-translate-y-0.5"
      style={{
        backgroundColor: bg,
        color: "var(--ink)",
        borderRadius: "var(--radius)",
        boxShadow: "var(--shadow)",
        transform: getDeterministicTilt(entity.id),
      }}
    >
      {/* Tiny punched hole on the left */}
      <span
        aria-hidden="true"
        className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
        style={{
          backgroundColor: "var(--paper)",
          boxShadow: "inset 0 1px 1px rgba(0, 0, 0, 0.2)",
        }}
      />
      <Link
        href={getEntityHref(entity)}
        className="font-handwritten no-underline hover:underline"
        style={{ color: "var(--ink)" }}
      >
        {labelPrefix}
        {entity.name}
      </Link>
      {onRemove ? (
        <button
          type="button"
          onClick={() => onRemove(entity.id)}
          aria-label={`Remove ${entity.name} tag`}
          className="ml-0.5 inline-flex items-center justify-center rounded opacity-60 transition-opacity hover:opacity-100"
          style={{ color: "var(--muted)" }}
        >
          <X className="h-3 w-3" />
        </button>
      ) : null}
    </span>
  );
}

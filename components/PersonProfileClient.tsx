"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Camera, Pencil, Plus, X } from "lucide-react";
import type { PersonDetail, PersonStatusMarker } from "@/lib/types";
import {
  updatePersonMetaAction,
  updatePersonStatusMarkersAction,
  uploadPersonAvatarAction,
} from "@/lib/actions";
import { preparePhotoForUpload } from "@/lib/photoClient";
import { formatDateHeader, getTodayDateString } from "@/lib/utils";
import { PaperClip } from "@/components/PaperClip";
import { StatSlip } from "@/components/StatSlip";
import { RoughSparkline } from "@/components/RoughSparkline";
import { MomentCard } from "@/components/MomentCard";
import { PhotoGrid } from "@/components/PhotoGrid";
import { EmptyNote } from "@/components/EmptyNote";

const STATUS_PRESETS = ["Met", "Friends", "Drifted", "Reconnected"];

export function PersonProfileClient({ detail }: { detail: PersonDetail }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(detail.avatarUrl);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [howWeMet, setHowWeMet] = useState(detail.meta.how_we_met ?? "");
  const [birthday, setBirthday] = useState(detail.meta.birthday ?? "");
  const [pinnedNote, setPinnedNote] = useState(detail.meta.pinned_note ?? "");
  const [editingMeta, setEditingMeta] = useState(false);

  const [markers, setMarkers] = useState<PersonStatusMarker[]>(() =>
    Array.isArray(detail.meta.status_markers)
      ? [...detail.meta.status_markers].sort((a, b) =>
          a.date.localeCompare(b.date)
        )
      : []
  );
  const [addingMarker, setAddingMarker] = useState(false);
  const [markerLabel, setMarkerLabel] = useState("Met");
  const [markerDate, setMarkerDate] = useState(getTodayDateString());

  const [activeTab, setActiveTab] = useState<
    "timeline" | "photos" | "conversations"
  >("timeline");
  const [isPending, startTransition] = useTransition();

  const currentStatus =
    markers.length > 0 ? markers[markers.length - 1]!.label : null;
  const firstMentionLabel = detail.firstMentioned
    ? `First mentioned ${formatDateHeader(detail.firstMentioned).fullDate}`
    : "No pages mentioning them yet";

  const handleAvatarUpload = async (file: File) => {
    setUploadingAvatar(true);
    try {
      const prepared = await preparePhotoForUpload(file);
      const fd = new FormData();
      fd.append("entityId", detail.entity.id);
      fd.append("file", prepared.file);
      const res = await uploadPersonAvatarAction(fd);
      if (res.avatarUrl) setAvatarUrl(res.avatarUrl);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveMeta = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      await updatePersonMetaAction({
        entityId: detail.entity.id,
        how_we_met: howWeMet,
        birthday,
        pinned_note: pinnedNote,
      });
      setEditingMeta(false);
    });
  };

  const handleAddMarker = (e: React.FormEvent) => {
    e.preventDefault();
    if (!markerLabel.trim() || !markerDate) return;
    const next = [...markers, { label: markerLabel.trim(), date: markerDate }].sort(
      (a, b) => a.date.localeCompare(b.date)
    );
    setMarkers(next);
    setAddingMarker(false);
    startTransition(async () => {
      await updatePersonStatusMarkersAction({
        entityId: detail.entity.id,
        status_markers: next,
      });
    });
  };

  const handleRemoveMarker = (idx: number) => {
    const next = markers.filter((_, i) => i !== idx);
    setMarkers(next);
    startTransition(async () => {
      await updatePersonStatusMarkersAction({
        entityId: detail.entity.id,
        status_markers: next,
      });
    });
  };

  const conversationMoments = detail.moments.filter(
    (m) => (m.importance ?? 0) >= 6
  );

  return (
    <div className="flex flex-col gap-8">
      {/* Header with PaperClip avatar */}
      <header className="flex items-center justify-between gap-6">
        <div className="flex items-center gap-6">
          <div className="relative shrink-0">
            <PaperClip className="absolute -top-4 left-1/2 z-10 -translate-x-1/2" />
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleAvatarUpload(f);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label={`Upload avatar for ${detail.entity.name}`}
              className="group relative flex h-24 w-24 cursor-pointer items-center justify-center overflow-hidden rounded-full transition-opacity"
              style={{
                backgroundColor: "var(--tag-person-bg)",
                color: "var(--ink)",
                boxShadow: "var(--shadow)",
              }}
            >
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={detail.entity.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-serif-body text-[34px]">
                  {detail.entity.name.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span
                className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100"
                style={{
                  backgroundColor: "rgba(27, 31, 59, 0.45)",
                  color: "var(--night-ink)",
                }}
              >
                <Camera className="h-5 w-5" />
              </span>
            </button>
            {uploadingAvatar ? (
              <span
                className="mt-1 block text-center text-[12px] italic"
                style={{ color: "var(--muted)" }}
              >
                Saving…
              </span>
            ) : null}
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1
                className="m-0 text-[38px] font-normal leading-tight"
                style={{ color: "var(--ink)" }}
              >
                {detail.entity.name}
              </h1>

              <button
                type="button"
                onClick={() => setAddingMarker((v) => !v)}
                className="font-handwritten inline-flex cursor-pointer items-center gap-1.5 px-3 py-0.5 text-[20px] transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: "var(--tag-bg)",
                  color: "var(--ink)",
                  borderRadius: "var(--radius)",
                  boxShadow: "var(--shadow)",
                }}
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: "var(--paper)" }}
                />
                <span>{currentStatus ?? "Set status"}</span>
              </button>
            </div>

            <p className="mt-1 mb-0 text-[15px]" style={{ color: "var(--muted)" }}>
              {firstMentionLabel}
            </p>
          </div>
        </div>
      </header>

      {/* Metadata strip: How we met, Birthday, Pinned note */}
      <section
        className="p-5"
        style={{
          backgroundColor: "var(--paper-2)",
          borderRadius: "var(--radius)",
          boxShadow: "var(--shadow)",
        }}
      >
        {editingMeta ? (
          <form onSubmit={handleSaveMeta} className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-4">
              <label className="flex flex-col gap-1 text-[14px]">
                <span style={{ color: "var(--muted)" }}>How we met</span>
                <input
                  type="text"
                  value={howWeMet}
                  onChange={(e) => setHowWeMet(e.target.value)}
                  placeholder="First day of college, coffee shop…"
                  className="px-3 py-1.5 text-[15px]"
                  style={{
                    backgroundColor: "var(--paper)",
                    color: "var(--ink)",
                    borderRadius: "var(--radius)",
                    border: "1px solid var(--rule)",
                  }}
                />
              </label>

              <label className="flex flex-col gap-1 text-[14px]">
                <span style={{ color: "var(--muted)" }}>Birthday</span>
                <input
                  type="text"
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                  placeholder="14 March"
                  className="px-3 py-1.5 text-[15px]"
                  style={{
                    backgroundColor: "var(--paper)",
                    color: "var(--ink)",
                    borderRadius: "var(--radius)",
                    border: "1px solid var(--rule)",
                  }}
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-[14px]">
              <span style={{ color: "var(--muted)" }}>Pinned note</span>
              <textarea
                rows={2}
                value={pinnedNote}
                onChange={(e) => setPinnedNote(e.target.value)}
                placeholder="Something worth remembering about them…"
                className="w-full resize-none px-3 py-1.5 text-[15px]"
                style={{
                  backgroundColor: "var(--paper)",
                  color: "var(--ink)",
                  borderRadius: "var(--radius)",
                  border: "1px solid var(--rule)",
                }}
              />
            </label>

            <div className="flex justify-end gap-3 text-[14px]">
              <button
                type="button"
                onClick={() => setEditingMeta(false)}
                className="cursor-pointer"
                style={{ color: "var(--muted)" }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="cursor-pointer px-4 py-1.5"
                style={{
                  backgroundColor: "var(--accent)",
                  color: "var(--paper-2)",
                  borderRadius: "var(--radius)",
                }}
              >
                {isPending ? "Saving…" : "Save details"}
              </button>
            </div>
          </form>
        ) : (
          <div className="flex items-start justify-between gap-6">
            <div className="grid flex-1 grid-cols-3 gap-6 text-[15px]">
              <div>
                <div className="text-[13px]" style={{ color: "var(--muted)" }}>
                  How we met
                </div>
                <div className="mt-0.5" style={{ color: "var(--ink)" }}>
                  {howWeMet || (
                    <span className="italic" style={{ color: "var(--muted)" }}>
                      Not written down yet
                    </span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-[13px]" style={{ color: "var(--muted)" }}>
                  Birthday
                </div>
                <div className="mt-0.5" style={{ color: "var(--ink)" }}>
                  {birthday || (
                    <span className="italic" style={{ color: "var(--muted)" }}>
                      —
                    </span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-[13px]" style={{ color: "var(--muted)" }}>
                  Pinned note
                </div>
                <div className="mt-0.5" style={{ color: "var(--ink)" }}>
                  {pinnedNote || (
                    <span className="italic" style={{ color: "var(--muted)" }}>
                      —
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setEditingMeta(true)}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-[13px] hover:opacity-80"
              style={{ color: "var(--muted)" }}
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit</span>
            </button>
          </div>
        )}
      </section>

      {/* Stat row: four StatSlips */}
      <section className="grid grid-cols-4 gap-4">
        <StatSlip
          id={`${detail.entity.id}-moments`}
          value={detail.stats.moments}
          label={detail.stats.moments === 1 ? "moment" : "moments"}
        />
        <StatSlip
          id={`${detail.entity.id}-good`}
          value={detail.stats.good}
          label="good"
        />
        <StatSlip
          id={`${detail.entity.id}-conflict`}
          value={detail.stats.conflict}
          label="conflict"
        />
        <StatSlip
          id={`${detail.entity.id}-important`}
          value={detail.stats.important}
          label="important"
        />
      </section>

      {/* Monthly interaction sparkline */}
      {detail.monthlyCounts.length > 0 ? (
        <section
          className="flex items-center justify-between gap-6 px-5 py-4"
          style={{
            backgroundColor: "var(--paper-2)",
            borderRadius: "var(--radius)",
            boxShadow: "var(--shadow)",
          }}
        >
          <div>
            <div className="text-[15px]" style={{ color: "var(--ink)" }}>
              Interaction frequency
            </div>
            <div className="text-[13px]" style={{ color: "var(--muted)" }}>
              {detail.monthlyCounts[0]!.month} →{" "}
              {detail.monthlyCounts[detail.monthlyCounts.length - 1]!.month}
            </div>
          </div>
          <RoughSparkline
            values={detail.monthlyCounts.map((m) => m.count)}
            width={280}
            height={44}
            ariaLabel={`Monthly interactions with ${detail.entity.name}`}
          />
        </section>
      ) : null}

      {/* Journey stepper */}
      <section
        className="p-5"
        style={{
          backgroundColor: "var(--paper-2)",
          borderRadius: "var(--radius)",
          boxShadow: "var(--shadow)",
        }}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2
            className="m-0 text-[16px] font-normal"
            style={{ color: "var(--muted)" }}
          >
            Relationship journey
          </h2>
          <button
            type="button"
            onClick={() => setAddingMarker((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1 text-[14px] hover:opacity-80"
            style={{ color: "var(--accent)" }}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add marker</span>
          </button>
        </div>

        {addingMarker ? (
          <form
            onSubmit={handleAddMarker}
            className="mb-4 flex flex-wrap items-center gap-3 p-3"
            style={{
              backgroundColor: "var(--paper)",
              borderRadius: "var(--radius)",
            }}
          >
            <div className="flex gap-1.5">
              {STATUS_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setMarkerLabel(preset)}
                  className="cursor-pointer px-2.5 py-1 text-[13px]"
                  style={{
                    backgroundColor:
                      markerLabel === preset
                        ? "var(--accent-soft)"
                        : "var(--paper-2)",
                    color: "var(--ink)",
                    borderRadius: "var(--radius)",
                  }}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={markerLabel}
              onChange={(e) => setMarkerLabel(e.target.value)}
              placeholder="Status label"
              className="px-2.5 py-1 text-[14px]"
              style={{
                backgroundColor: "var(--paper-2)",
                color: "var(--ink)",
                borderRadius: "var(--radius)",
                border: "1px solid var(--rule)",
              }}
            />
            <input
              type="date"
              value={markerDate}
              onChange={(e) => setMarkerDate(e.target.value)}
              className="px-2.5 py-1 text-[14px]"
              style={{
                backgroundColor: "var(--paper-2)",
                color: "var(--ink)",
                borderRadius: "var(--radius)",
                border: "1px solid var(--rule)",
              }}
            />
            <button
              type="submit"
              className="cursor-pointer px-3 py-1 text-[14px]"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--paper-2)",
                borderRadius: "var(--radius)",
              }}
            >
              Add
            </button>
          </form>
        ) : null}

        {markers.length === 0 ? (
          <p className="m-0 text-[15px] italic" style={{ color: "var(--muted)" }}>
            No status markers yet — add when you met or how things shifted.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {markers.map((m, idx) => (
              <div key={`${m.label}-${m.date}-${idx}`} className="flex items-center gap-2">
                <div
                  className="group relative flex flex-col px-3 py-1.5"
                  style={{
                    backgroundColor: "var(--paper)",
                    borderRadius: "var(--radius)",
                    border: "1px solid var(--rule)",
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[15px]" style={{ color: "var(--ink)" }}>
                      {m.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveMarker(idx)}
                      aria-label={`Remove ${m.label} marker`}
                      className="cursor-pointer opacity-40 hover:opacity-100"
                      style={{ color: "var(--muted)" }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                  <span
                    className="font-handwritten text-[16px]"
                    style={{ color: "var(--muted)" }}
                  >
                    {formatDateHeader(m.date).fullDate}
                  </span>
                </div>

                {idx < markers.length - 1 ? (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 36 12"
                    className="h-3 w-9 shrink-0"
                    style={{ color: "var(--muted)" }}
                  >
                    <path
                      d="M2 6 Q 18 3 32 6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeDasharray="3 3"
                    />
                    <path
                      d="M28 3 L33 6 L28 9"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Tabs: Timeline / Photos / Conversations */}
      <div>
        <div
          className="mb-6 flex items-center gap-6 pb-2"
          style={{ borderBottom: "1px solid var(--rule)" }}
        >
          {(
            [
              ["timeline", `Timeline (${detail.moments.length})`],
              ["photos", `Photos (${detail.photos.length})`],
              ["conversations", `Conversations (${conversationMoments.length})`],
            ] as const
          ).map(([tabKey, label]) => {
            const active = activeTab === tabKey;
            return (
              <button
                key={tabKey}
                type="button"
                onClick={() => setActiveTab(tabKey)}
                className="tabular-nums cursor-pointer pb-1 text-[16px] transition-colors"
                style={{
                  color: active ? "var(--ink)" : "var(--muted)",
                  borderBottom: active
                    ? "2px solid var(--accent)"
                    : "2px solid transparent",
                }}
              >
                {label}
              </button>
            );
          })}
        </div>

        {activeTab === "timeline" ? (
          detail.moments.length === 0 ? (
            <EmptyNote
              line="You haven't written about them yet."
              action={
                <Link
                  href={`/journal/${getTodayDateString()}`}
                  className="text-[16px] underline underline-offset-4"
                  style={{ color: "var(--accent)" }}
                >
                  Write on today&apos;s page →
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-2 items-start gap-6">
              {detail.moments.map((moment, idx) => (
                <MomentCard
                  key={moment.blockId}
                  moment={moment}
                  currentThemeId={detail.entity.id}
                  staggerOffset={idx % 2 === 1}
                />
              ))}
            </div>
          )
        ) : activeTab === "photos" ? (
          <PhotoGrid
            items={detail.photos}
            emptyLine={`You haven't taped any photos under @${detail.entity.name} yet.`}
          />
        ) : conversationMoments.length === 0 ? (
          <EmptyNote line="No high-importance conversations recorded yet (importance 6 or higher)." />
        ) : (
          <div className="grid grid-cols-2 items-start gap-6">
            {conversationMoments.map((moment, idx) => (
              <MomentCard
                key={moment.blockId}
                moment={moment}
                currentThemeId={detail.entity.id}
                staggerOffset={idx % 2 === 1}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

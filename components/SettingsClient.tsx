"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Pencil, Plus, Trash2 } from "lucide-react";
import type { ThemeSummary } from "@/lib/types";
import {
  createThemeAction,
  deleteEntityAction,
  renameEntityAction,
  signOutAction,
  updatePasswordAction,
} from "@/lib/actions";
import { ConfirmDialog } from "@/components/ConfirmDialog";

type ThemePref = "system" | "light" | "dark";

export function SettingsClient({
  email,
  themes,
}: {
  email: string;
  themes: ThemeSummary[];
}) {
  const router = useRouter();
  const [themePref, setThemePref] = useState<ThemePref>("system");

  const [newThemeName, setNewThemeName] = useState("");
  const [editingThemeId, setEditingThemeId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [confirmDeleteThemeId, setConfirmDeleteThemeId] = useState<
    string | null
  >(null);

  const [newPassword, setNewPassword] = useState("");
  const [passwordStatus, setPasswordStatus] = useState<string | null>(null);
  const [themeError, setThemeError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    try {
      const saved = localStorage.getItem("theme-preference") as ThemePref | null;
      if (saved === "light" || saved === "dark" || saved === "system") {
        setThemePref(saved);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const applyThemePreference = (next: ThemePref) => {
    setThemePref(next);
    try {
      localStorage.setItem("theme-preference", next);
    } catch {
      // Ignore storage errors
    }
    if (next === "system") {
      document.documentElement.removeAttribute("data-theme");
    } else {
      document.documentElement.setAttribute("data-theme", next);
    }
  };

  const handleAddTheme = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newThemeName.trim();
    if (!clean) return;
    setThemeError(null);
    startTransition(async () => {
      try {
        await createThemeAction(clean);
        setNewThemeName("");
        router.refresh();
      } catch (err) {
        setThemeError(
          err instanceof Error ? err.message : "Could not create theme."
        );
      }
    });
  };

  const handleRenameTheme = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingThemeId || !editingName.trim()) return;
    setThemeError(null);
    startTransition(async () => {
      try {
        await renameEntityAction({
          entityId: editingThemeId,
          name: editingName.trim(),
        });
        setEditingThemeId(null);
        setEditingName("");
        router.refresh();
      } catch (err) {
        setThemeError(
          err instanceof Error ? err.message : "Could not rename theme."
        );
      }
    });
  };

  const handleDeleteTheme = () => {
    if (!confirmDeleteThemeId) return;
    const id = confirmDeleteThemeId;
    setConfirmDeleteThemeId(null);
    startTransition(async () => {
      await deleteEntityAction(id);
      router.refresh();
    });
  };

  const handlePasswordChange = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordStatus(null);
    startTransition(async () => {
      const res = await updatePasswordAction(newPassword);
      if (res.error) {
        setPasswordStatus(res.error);
      } else {
        setNewPassword("");
        setPasswordStatus("Password updated.");
      }
    });
  };

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      {/* 1. Export */}
      <section
        className="p-6"
        style={{
          backgroundColor: "var(--paper-2)",
          borderRadius: "var(--radius)",
          boxShadow: "var(--shadow)",
        }}
      >
        <h2
          className="m-0 text-[24px] font-normal"
          style={{ color: "var(--ink)" }}
        >
          Export your notebook
        </h2>
        <p className="mt-1 mb-5 text-[16px]" style={{ color: "var(--muted)" }}>
          Downloads a ZIP archive with one Markdown page per day (including
          tags) and a full JSON backup.
        </p>

        <a
          href="/api/export"
          download
          className="inline-flex items-center gap-2 px-5 py-2.5 text-[16px] no-underline transition-opacity hover:opacity-90"
          style={{
            backgroundColor: "var(--accent)",
            color: "var(--paper-2)",
            borderRadius: "var(--radius)",
            boxShadow: "var(--shadow)",
          }}
        >
          <Download className="h-4 w-4" />
          <span>Download ZIP backup</span>
        </a>
      </section>

      {/* 2. Appearance */}
      <section
        className="p-6"
        style={{
          backgroundColor: "var(--paper-2)",
          borderRadius: "var(--radius)",
          boxShadow: "var(--shadow)",
        }}
      >
        <h2
          className="m-0 text-[24px] font-normal"
          style={{ color: "var(--ink)" }}
        >
          Appearance
        </h2>
        <p className="mt-1 mb-4 text-[16px]" style={{ color: "var(--muted)" }}>
          Follows your system setting by default, or pick a paper tone here.
        </p>

        <div className="flex gap-3">
          {(
            [
              ["system", "System"],
              ["light", "Warm paper"],
              ["dark", "Evening paper"],
            ] as const
          ).map(([pref, label]) => {
            const active = themePref === pref;
            return (
              <button
                key={pref}
                type="button"
                aria-pressed={active}
                onClick={() => applyThemePreference(pref)}
                className="cursor-pointer px-4 py-2 text-[15px] transition-colors"
                style={{
                  backgroundColor: active ? "var(--accent)" : "var(--paper)",
                  color: active ? "var(--paper-2)" : "var(--ink)",
                  borderRadius: "var(--radius)",
                  border: "1px solid var(--rule)",
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Starter & Custom Themes manager */}
      <section
        className="p-6"
        style={{
          backgroundColor: "var(--paper-2)",
          borderRadius: "var(--radius)",
          boxShadow: "var(--shadow)",
        }}
      >
        <h2
          className="m-0 text-[24px] font-normal"
          style={{ color: "var(--ink)" }}
        >
          Themes
        </h2>
        <p className="mt-1 mb-4 text-[16px]" style={{ color: "var(--muted)" }}>
          Rename or organize your themes without breaking any tagged moments.
        </p>

        <form onSubmit={handleAddTheme} className="mb-5 flex gap-2">
          <input
            type="text"
            value={newThemeName}
            onChange={(e) => setNewThemeName(e.target.value)}
            placeholder="New theme name…"
            className="flex-1 px-3 py-1.5 text-[15px]"
            style={{
              backgroundColor: "var(--paper)",
              color: "var(--ink)",
              borderRadius: "var(--radius)",
              border: "1px solid var(--rule)",
            }}
          />
          <button
            type="submit"
            disabled={isPending || !newThemeName.trim()}
            className="inline-flex cursor-pointer items-center gap-1.5 px-4 py-1.5 text-[15px] disabled:opacity-50"
            style={{
              backgroundColor: "var(--accent-soft)",
              color: "var(--ink)",
              borderRadius: "var(--radius)",
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Add theme</span>
          </button>
        </form>

        {themeError ? (
          <p className="mb-3 text-[14px]" style={{ color: "var(--danger)" }}>
            {themeError}
          </p>
        ) : null}

        {themes.length === 0 ? (
          <p className="m-0 text-[15px] italic" style={{ color: "var(--muted)" }}>
            No themes yet. Add one above or type #theme while writing.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {themes.map(({ entity, momentCount }) => (
              <div
                key={entity.id}
                className="flex items-center justify-between gap-4 px-3 py-2"
                style={{
                  backgroundColor: "var(--paper)",
                  borderRadius: "var(--radius)",
                }}
              >
                {editingThemeId === entity.id ? (
                  <form
                    onSubmit={handleRenameTheme}
                    className="flex flex-1 items-center gap-2"
                  >
                    <input
                      autoFocus
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      className="flex-1 px-2.5 py-1 text-[15px]"
                      style={{
                        backgroundColor: "var(--paper-2)",
                        color: "var(--ink)",
                        borderRadius: "var(--radius)",
                        border: "1px solid var(--rule)",
                      }}
                    />
                    <button
                      type="submit"
                      className="cursor-pointer text-[14px]"
                      style={{ color: "var(--accent)" }}
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingThemeId(null)}
                      className="cursor-pointer text-[14px]"
                      style={{ color: "var(--muted)" }}
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <>
                    <div className="flex items-baseline gap-3">
                      <span
                        className="font-handwritten text-[22px]"
                        style={{ color: "var(--ink)" }}
                      >
                        #{entity.name}
                      </span>
                      <span
                        className="tabular-nums text-[13px]"
                        style={{ color: "var(--muted)" }}
                      >
                        {momentCount} {momentCount === 1 ? "moment" : "moments"}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingThemeId(entity.id);
                          setEditingName(entity.name);
                        }}
                        aria-label={`Rename ${entity.name}`}
                        className="cursor-pointer p-1 opacity-70 hover:opacity-100"
                        style={{ color: "var(--muted)" }}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteThemeId(entity.id)}
                        aria-label={`Delete ${entity.name}`}
                        className="cursor-pointer p-1 opacity-70 hover:opacity-100"
                        style={{ color: "var(--danger)" }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Account */}
      <section
        className="p-6"
        style={{
          backgroundColor: "var(--paper-2)",
          borderRadius: "var(--radius)",
          boxShadow: "var(--shadow)",
        }}
      >
        <h2
          className="m-0 text-[24px] font-normal"
          style={{ color: "var(--ink)" }}
        >
          Account
        </h2>
        <p className="mt-1 mb-5 text-[16px]" style={{ color: "var(--muted)" }}>
          Signed in as <span style={{ color: "var(--ink)" }}>{email}</span>
        </p>

        <form onSubmit={handlePasswordChange} className="mb-6 flex gap-2">
          <input
            type="password"
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 6 characters)"
            className="flex-1 px-3 py-1.5 text-[15px]"
            style={{
              backgroundColor: "var(--paper)",
              color: "var(--ink)",
              borderRadius: "var(--radius)",
              border: "1px solid var(--rule)",
            }}
          />
          <button
            type="submit"
            disabled={isPending || newPassword.length < 6}
            className="cursor-pointer px-4 py-1.5 text-[15px] disabled:opacity-50"
            style={{
              backgroundColor: "var(--accent-soft)",
              color: "var(--ink)",
              borderRadius: "var(--radius)",
            }}
          >
            Update password
          </button>
        </form>

        {passwordStatus ? (
          <p className="mb-4 text-[14px]" style={{ color: "var(--accent)" }}>
            {passwordStatus}
          </p>
        ) : null}

        <form action={signOutAction}>
          <button
            type="submit"
            className="cursor-pointer px-4 py-2 text-[15px] transition-opacity hover:opacity-85"
            style={{
              backgroundColor: "var(--paper)",
              color: "var(--danger)",
              borderRadius: "var(--radius)",
              border: "1px solid var(--rule)",
            }}
          >
            Sign out
          </button>
        </form>
      </section>

      <ConfirmDialog
        open={Boolean(confirmDeleteThemeId)}
        title="Remove this theme?"
        description="Your journal entries stay safe; only this theme tag will be removed."
        confirmLabel="Remove theme"
        cancelLabel="Keep it"
        onConfirm={handleDeleteTheme}
        onCancel={() => setConfirmDeleteThemeId(null)}
      />
    </div>
  );
}

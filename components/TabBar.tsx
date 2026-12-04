"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search, Settings, LogOut } from "lucide-react";
import { signOutAction } from "@/lib/actions";
import { CommandPalette } from "@/components/CommandPalette";

const TABS = [
  { label: "Home", href: "/", match: (p: string) => p === "/" },
  {
    label: "Journal",
    href: "/journal",
    match: (p: string) => p.startsWith("/journal") || p.startsWith("/import"),
  },
  {
    label: "Themes",
    href: "/themes",
    match: (p: string) => p.startsWith("/themes"),
  },
  {
    label: "People",
    href: "/people",
    match: (p: string) => p.startsWith("/people"),
  },
  {
    label: "Books",
    href: "/books",
    match: (p: string) => p.startsWith("/books"),
  },
  {
    label: "Growth",
    href: "/growth",
    match: (p: string) => p.startsWith("/growth"),
  },
  {
    label: "Turning Points",
    href: "/turning-points",
    match: (p: string) => p.startsWith("/turning-points"),
    isNight: true,
  },
];

export function TabBar({ isAuthenticated }: { isAuthenticated: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const pendingG = useRef(false);
  const gTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if (isEditable) return;

      if (e.key.toLowerCase() === "g" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        pendingG.current = true;
        if (gTimer.current) clearTimeout(gTimer.current);
        gTimer.current = setTimeout(() => {
          pendingG.current = false;
        }, 900);
        return;
      }

      if (pendingG.current) {
        if (e.key.toLowerCase() === "h") {
          e.preventDefault();
          pendingG.current = false;
          router.push("/");
        } else if (e.key.toLowerCase() === "j") {
          e.preventDefault();
          pendingG.current = false;
          router.push("/journal");
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (gTimer.current) clearTimeout(gTimer.current);
    };
  }, [router]);

  if (!isAuthenticated || pathname === "/login") {
    return null;
  }

  return (
    <>
      <header
        className="w-full pt-4"
        style={{
          backgroundColor: "var(--paper-tab)",
          borderBottom: "1px solid var(--rule)",
        }}
      >
        <div className="mx-auto flex max-w-[1100px] items-end justify-between px-12">
          <nav aria-label="Primary" className="flex items-end gap-1.5">
            {TABS.map((tab) => {
              const active = tab.match(pathname);

              let bg = active ? "var(--paper)" : "var(--paper-tab)";
              let color = active ? "var(--ink)" : "var(--muted)";

              if (tab.isNight) {
                bg = active ? "var(--night)" : "var(--accent-soft)";
                color = active ? "var(--night-ink)" : "var(--accent)";
              }

              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className="relative px-4 py-2 text-[15px] no-underline transition-transform duration-150 ease-out"
                  style={{
                    backgroundColor: bg,
                    color,
                    borderTopLeftRadius: "var(--radius)",
                    borderTopRightRadius: "var(--radius)",
                    marginBottom: active ? "-1px" : "0px",
                    paddingBottom: active ? "10px" : "8px",
                    boxShadow: active
                      ? "0 -1px 3px rgba(42, 38, 34, 0.05)"
                      : "none",
                  }}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-4 pb-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search notebook (⌘K)"
              className="inline-flex cursor-pointer items-center gap-1.5 text-[14px] transition-opacity hover:opacity-80"
              style={{ color: "var(--muted)" }}
            >
              <Search className="h-4 w-4" />
              <span className="tabular-nums text-[13px]">⌘K</span>
            </button>

            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 text-[14px] no-underline transition-opacity hover:opacity-80"
              style={{
                color: pathname.startsWith("/settings")
                  ? "var(--ink)"
                  : "var(--muted)",
              }}
            >
              <Settings className="h-4 w-4" />
              <span>Settings</span>
            </Link>

            <form action={signOutAction}>
              <button
                type="submit"
                className="inline-flex cursor-pointer items-center gap-1 text-[14px] transition-opacity hover:opacity-80"
                style={{ color: "var(--muted)" }}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}

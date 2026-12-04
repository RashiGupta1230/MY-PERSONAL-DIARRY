"use client";

import { useState, useTransition } from "react";
import { signInAction, signUpAction } from "@/lib/actions";

export function LoginForm() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      if (mode === "signin") {
        const res = await signInAction(formData);
        if (res?.error) setError(res.error);
      } else {
        const res = await signUpAction(formData);
        if (res?.error) setError(res.error);
        if (res?.message) setMessage(res.message);
      }
    });
  }

  return (
    <div
      className="paper-card mx-auto w-full max-w-md p-8"
      style={{ transform: "rotate(-0.4deg)" }}
    >
      <h1
        className="m-0 text-[34px] font-normal leading-tight"
        style={{ color: "var(--ink)" }}
      >
        {mode === "signin" ? "Open your notebook" : "Begin a notebook"}
      </h1>
      <p className="mt-1 mb-6 text-[16px]" style={{ color: "var(--muted)" }}>
        {mode === "signin"
          ? "Quiet pages, kept just for you."
          : "Create your private account to start writing."}
      </p>

      <form action={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-[15px]">
          <span style={{ color: "var(--muted)" }}>Email</span>
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            className="px-3 py-2 text-[16px]"
            style={{
              backgroundColor: "var(--paper)",
              color: "var(--ink)",
              borderRadius: "var(--radius)",
              border: "1px solid var(--rule)",
            }}
          />
        </label>

        <label className="flex flex-col gap-1.5 text-[15px]">
          <span style={{ color: "var(--muted)" }}>Password</span>
          <input
            type="password"
            name="password"
            required
            minLength={6}
            autoComplete={
              mode === "signin" ? "current-password" : "new-password"
            }
            placeholder="••••••••"
            className="px-3 py-2 text-[16px]"
            style={{
              backgroundColor: "var(--paper)",
              color: "var(--ink)",
              borderRadius: "var(--radius)",
              border: "1px solid var(--rule)",
            }}
          />
        </label>

        {error ? (
          <p className="m-0 text-[14px]" style={{ color: "var(--danger)" }}>
            {error}
          </p>
        ) : null}

        {message ? (
          <p className="m-0 text-[14px]" style={{ color: "var(--accent)" }}>
            {message}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isPending}
          className="mt-2 cursor-pointer px-5 py-2.5 text-[16px] transition-opacity hover:opacity-90 disabled:opacity-60"
          style={{
            backgroundColor: "var(--accent)",
            color: "var(--paper-2)",
            borderRadius: "var(--radius)",
            boxShadow: "var(--shadow)",
          }}
        >
          {isPending
            ? "Opening…"
            : mode === "signin"
            ? "Open notebook"
            : "Create account"}
        </button>
      </form>

      <div className="mt-6 pt-4" style={{ borderTop: "1px solid var(--rule)" }}>
        <button
          type="button"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setError(null);
            setMessage(null);
          }}
          className="cursor-pointer text-[14px] underline underline-offset-4 hover:opacity-80"
          style={{ color: "var(--muted)" }}
        >
          {mode === "signin"
            ? "First time here? Create your account"
            : "Already have a notebook? Sign in"}
        </button>
      </div>
    </div>
  );
}

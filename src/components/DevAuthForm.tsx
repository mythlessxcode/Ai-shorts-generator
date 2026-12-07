"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { safeRedirectPath } from "@/lib/utils";

export function DevAuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");

    const response = await fetch("/api/dev/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        name: mode === "sign-up" ? name : undefined,
      }),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      setError(payload?.error ?? "Could not start a session.");
      setPending(false);
      return;
    }

    const redirect = safeRedirectPath(
      new URLSearchParams(window.location.search).get("redirect_url"),
    );
    router.push(redirect);
    router.refresh();
  }

  return (
    <form
      onSubmit={onSubmit}
      className="w-full max-w-md space-y-4 rounded-3xl border border-line bg-card p-6"
    >
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-muted">
          Local session
        </p>
        <h1 className="mt-2 text-2xl font-semibold">
          {mode === "sign-in" ? "Sign in" : "Create an account"}
        </h1>
        <p className="mt-2 text-sm text-muted">
          Clerk keys are not set, so this development session is stored in
          Postgres and an httpOnly cookie.
        </p>
      </div>
      {mode === "sign-up" ? (
        <label className="block text-sm">
          Name
          <input
            className="mt-1 w-full rounded-2xl border border-line bg-background px-3 py-2"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </label>
      ) : null}
      <label className="block text-sm">
        Email
        <input
          type="email"
          className="mt-1 w-full rounded-2xl border border-line bg-background px-3 py-2"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </label>
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Working..." : mode === "sign-in" ? "Continue" : "Create account"}
      </Button>
    </form>
  );
}

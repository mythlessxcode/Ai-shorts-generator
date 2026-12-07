"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { platformLabels, socialPlatforms, type SocialPlatform } from "@/lib/platforms";

type Account = { platform: string; displayName: string | null };

export function SchedulePanel({
  clipId,
  initialCaption,
  accounts,
  scheduledLabel,
}: {
  clipId: number;
  initialCaption: string;
  accounts: Account[];
  scheduledLabel: string | null;
}) {
  const [displayName, setDisplayName] = useState("");
  const [platform, setPlatform] = useState<SocialPlatform>("youtube_shorts");
  const [caption, setCaption] = useState(initialCaption);
  const [hashtags, setHashtags] = useState("#shorts");
  const [when, setWhen] = useState("");
  const [selected, setSelected] = useState<SocialPlatform[]>([]);
  const [message, setMessage] = useState(scheduledLabel ?? "");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [linked, setLinked] = useState(accounts);

  async function connect(event: FormEvent) {
    event.preventDefault();
    setError("");
    const response = await fetch("/api/social", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ platform, displayName }),
    });
    const payload = (await response.json()) as Account & { error?: string };
    if (!response.ok) {
      setError(payload.error ?? "Could not connect that profile.");
      return;
    }
    setLinked((current) => [
      ...current.filter((account) => account.platform !== payload.platform),
      payload,
    ]);
    setDisplayName("");
  }

  function toggle(value: SocialPlatform) {
    setSelected((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    );
  }

  async function schedule(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    const response = await fetch(`/api/clips/${clipId}/schedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        caption,
        hashtags,
        scheduledAt: new Date(when).toISOString(),
        platforms: selected,
      }),
    });
    const payload = (await response.json()) as {
      error?: string;
      post?: { id: string; status?: string };
    };
    if (!response.ok || !payload.post) {
      setError(payload.error ?? "Could not schedule the short.");
      setPending(false);
      return;
    }
    setMessage(`Scheduled as ${payload.post.id}`);
    setPending(false);
  }

  return (
    <section className="mt-8 grid gap-6 lg:grid-cols-2">
      <form onSubmit={connect} className="rounded-3xl border border-line bg-card p-5">
        <h2 className="text-lg font-semibold">Connected profiles</h2>
        <ul className="mt-3 space-y-1 text-sm text-muted">
          {linked.length === 0 ? <li>None yet.</li> : null}
          {linked.map((account) => (
            <li key={account.platform}>
              {platformLabels[account.platform as SocialPlatform] ?? account.platform}
              {account.displayName ? ` · ${account.displayName}` : ""}
            </li>
          ))}
        </ul>
        <label className="mt-4 block text-sm">
          Platform
          <select
            className="mt-1 w-full rounded-2xl border border-line bg-background px-3 py-2"
            value={platform}
            onChange={(event) => setPlatform(event.target.value as SocialPlatform)}
          >
            {socialPlatforms.map((item) => (
              <option key={item} value={item}>
                {platformLabels[item]}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-3 block text-sm">
          Display name
          <input
            className="mt-1 w-full rounded-2xl border border-line bg-background px-3 py-2"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            required
          />
        </label>
        <Button type="submit" className="mt-4" variant="ghost">
          {linked.some((account) => account.platform === platform)
            ? "Update profile"
            : "Connect profile"}
        </Button>
      </form>
      <form onSubmit={schedule} className="rounded-3xl border border-line bg-card p-5">
        <h2 className="text-lg font-semibold">Schedule</h2>
        <label className="mt-4 block text-sm">
          Caption
          <textarea
            className="mt-1 min-h-24 w-full rounded-2xl border border-line bg-background px-3 py-2"
            value={caption}
            onChange={(event) => setCaption(event.target.value)}
            required
          />
        </label>
        <label className="mt-3 block text-sm">
          Hashtags
          <input
            className="mt-1 w-full rounded-2xl border border-line bg-background px-3 py-2"
            value={hashtags}
            onChange={(event) => setHashtags(event.target.value)}
          />
        </label>
        <label className="mt-3 block text-sm">
          Publish time
          <input
            className="mt-1 w-full rounded-2xl border border-line bg-background px-3 py-2"
            type="datetime-local"
            value={when}
            onChange={(event) => setWhen(event.target.value)}
            required
          />
        </label>
        <div className="mt-3 space-y-2 text-sm">
          {socialPlatforms.map((item) => (
            <label key={item} className="flex items-center gap-2">
              <input
                type="checkbox"
                disabled={!linked.some((account) => account.platform === item)}
                checked={selected.includes(item)}
                onChange={() => toggle(item)}
              />
              {platformLabels[item]}
            </label>
          ))}
        </div>
        <Button type="submit" className="mt-4" disabled={pending || selected.length === 0}>
          {pending ? "Scheduling..." : "Schedule post"}
        </Button>
        {message ? <p className="mt-3 text-sm text-accent">{message}</p> : null}
        {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}
      </form>
    </section>
  );
}

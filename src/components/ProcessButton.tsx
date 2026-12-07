"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function ProcessButton({ videoId }: { videoId: number }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    setPending(true);
    setError("");
    const response = await fetch(`/api/videos/${videoId}/process`, {
      method: "POST",
    });
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    if (!response.ok) {
      setError(payload?.error ?? "Processing failed.");
      setPending(false);
      return;
    }
    window.location.reload();
  }

  return (
    <div className="mt-6">
      <Button type="button" onClick={run} disabled={pending}>
        {pending ? "Finding clips..." : "Find clips"}
      </Button>
      {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}
    </div>
  );
}

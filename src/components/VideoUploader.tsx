"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { validateUpload } from "@/lib/upload-rules";

export function VideoUploader() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    const problem = validateUpload({
      fileName: file.name,
      contentType: file.type || "video/mp4",
      size: file.size,
    });
    if (problem) {
      setError(problem);
      return;
    }

    setPending(true);
    setError("");
    setProgress(0);

    const created = await fetch("/api/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: file.name,
        contentType: file.type || "video/mp4",
        size: file.size,
        title,
      }),
    });
    const payload = (await created.json()) as {
      error?: string;
      videoId?: number;
      uploadUrl?: string;
      headers?: Record<string, string>;
    };
    if (!created.ok || !payload.uploadUrl || !payload.videoId) {
      setError(payload.error ?? "Could not start the upload.");
      setPending(false);
      return;
    }

    try {
      await putFile(payload.uploadUrl, file, payload.headers ?? {}, setProgress);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Upload failed.");
      setPending(false);
      return;
    }

    const completed = await fetch(`/api/videos/${payload.videoId}/complete`, {
      method: "POST",
    });
    if (!completed.ok) {
      const body = (await completed.json().catch(() => null)) as {
        error?: string;
      } | null;
      setError(body?.error ?? "Could not save the video.");
      setPending(false);
      return;
    }

    router.push(`/dashboard/videos/${payload.videoId}`);
    router.refresh();
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-3xl border border-line bg-card p-5"
    >
      <h2 className="text-lg font-semibold">Upload a long video</h2>
      <p className="mt-1 text-sm text-muted">MP4, MOV, or WebM. Up to 500 MB.</p>
      <label className="mt-4 block text-sm">
        Title
        <input
          className="mt-1 w-full rounded-2xl border border-line bg-background px-3 py-2"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Friday podcast"
        />
      </label>
      <label className="mt-3 block text-sm">
        File
        <input
          className="mt-1 block w-full text-sm"
          type="file"
          accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          required
        />
      </label>
      {progress > 0 ? (
        <p className="mt-3 text-sm text-muted">Uploaded {progress}%</p>
      ) : null}
      {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}
      <Button type="submit" className="mt-4" disabled={pending}>
        {pending ? "Uploading..." : "Upload"}
      </Button>
    </form>
  );
}

function putFile(
  url: string,
  file: File,
  headers: Record<string, string>,
  onProgress: (value: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    Object.entries(headers).forEach(([key, value]) => {
      xhr.setRequestHeader(key, value);
    });
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error("The storage service rejected the file."));
    };
    xhr.onerror = () => reject(new Error("The upload connection failed."));
    xhr.send(file);
  });
}

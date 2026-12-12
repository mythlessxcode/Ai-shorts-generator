import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { ProcessButton } from "@/components/ProcessButton";
import { db } from "@/db";
import { clips, videos } from "@/db/schema";
import { parsePositiveIntId } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export default async function VideoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const { id } = await params;
  const videoId = parsePositiveIntId(id);
  if (!videoId) notFound();
  const video = await db.query.videos.findFirst({
    where: and(eq(videos.id, videoId), eq(videos.userId, user.clerkId)),
  });
  if (!video) notFound();

  const foundClips = await db
    .select()
    .from(clips)
    .where(eq(clips.videoId, video.id))
    .orderBy(asc(clips.startTime));

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-6 py-10">
      <Link href="/dashboard" className="text-sm text-muted">
        Library
      </Link>
      <h1 className="mt-3 text-3xl font-semibold">{video.title}</h1>
      <p className="mt-2 text-sm uppercase tracking-wide text-muted">
        {video.status.replaceAll("_", " ")}
        {video.duration ? ` · ${video.duration}s` : ""}
        {` · ${user.credits} credits`}
      </p>
      {video.error ? <p className="mt-3 text-sm text-red-300">{video.error}</p> : null}
      {video.status === "uploaded" || video.status === "completed" || video.status === "failed" ? (
        <video
          className="mt-6 w-full rounded-3xl bg-black"
          controls
          src={video.originalVideoUrl}
        />
      ) : null}
      {video.status === "uploaded" || video.status === "failed" ? (
        <ProcessButton videoId={video.id} />
      ) : null}
      <section className="mt-8 space-y-3">
        {foundClips.map((clip) => (
          <Link
            key={clip.id}
            href={`/dashboard/clips/${clip.id}`}
            className="block rounded-3xl border border-line bg-card px-5 py-4"
          >
            <h2 className="font-medium">{clip.title}</h2>
            <p className="mt-1 text-sm text-muted">
              {clip.startTime}s – {clip.endTime}s
            </p>
            {clip.description ? (
              <p className="mt-2 text-sm">{clip.description}</p>
            ) : null}
          </Link>
        ))}
      </section>
    </main>
  );
}

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { SchedulePanel } from "@/components/SchedulePanel";
import { CaptionStudio } from "@/components/CaptionStudio";
import { db } from "@/db";
import { clips, socialAccounts, videos } from "@/db/schema";
import { parsePositiveIntId } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { defaultCaptionStyle } from "@/lib/media-types";

export default async function ClipPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const { id } = await params;
  const clipId = parsePositiveIntId(id);
  if (!clipId) notFound();
  const [row] = await db
    .select({ clip: clips, video: videos })
    .from(clips)
    .innerJoin(videos, eq(clips.videoId, videos.id))
    .where(and(eq(clips.id, clipId), eq(videos.userId, user.clerkId)))
    .limit(1);
  if (!row) notFound();

  const accounts = await db
    .select({
      platform: socialAccounts.platform,
      displayName: socialAccounts.displayName,
    })
    .from(socialAccounts)
    .where(eq(socialAccounts.userId, user.clerkId));

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-6 py-10">
      <Link href={`/dashboard/videos/${row.video.id}`} className="text-sm text-muted">
        {row.video.title}
      </Link>
      <h1 className="mt-3 text-3xl font-semibold">{row.clip.title}</h1>
      <p className="mt-2 text-sm text-muted">
        {row.clip.startTime}s – {row.clip.endTime}s · {row.clip.status}
      </p>
      <CaptionStudio
        clipId={row.clip.id}
        videoUrl={row.video.originalVideoUrl}
        renderedUrl={row.clip.renderedVideoUrl}
        startTime={row.clip.startTime}
        endTime={row.clip.endTime}
        words={row.clip.transcriptJson ?? []}
        initialStyle={row.clip.captionStyle ?? defaultCaptionStyle}
      />
      <SchedulePanel
        clipId={row.clip.id}
        initialCaption={row.clip.description || row.clip.title || "New short"}
        accounts={accounts}
        scheduledLabel={
          row.clip.socialPostId ? `Scheduled as ${row.clip.socialPostId}` : null
        }
      />
    </main>
  );
}

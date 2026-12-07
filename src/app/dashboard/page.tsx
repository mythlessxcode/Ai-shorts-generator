import Link from "next/link";
import { redirect } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { desc, eq } from "drizzle-orm";
import { Suspense } from "react";
import { VideoUploader } from "@/components/VideoUploader";
import { db } from "@/db";
import { videos } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const library = await db
    .select()
    .from(videos)
    .where(eq(videos.userId, user.clerkId))
    .orderBy(desc(videos.createdAt));

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-6 py-10">
      <header className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-accent">
            Library
          </p>
          <h1 className="mt-2 text-3xl font-semibold">
            {user.name ?? user.email}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-sm text-muted">{user.credits} credits</p>
          <Suspense fallback={<span className="text-sm text-muted">…</span>}>
            <UserButton />
          </Suspense>
        </div>
      </header>
      <div className="mt-8 grid gap-6 lg:grid-cols-[320px_1fr]">
        <VideoUploader />
        <section className="space-y-3">
          {library.length === 0 ? (
            <p className="rounded-3xl border border-dashed border-line p-8 text-sm text-muted">
              No videos yet.
            </p>
          ) : (
            library.map((video) => (
              <Link
                key={video.id}
                href={`/dashboard/videos/${video.id}`}
                className="block rounded-3xl border border-line bg-card px-5 py-4"
              >
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-medium">{video.title}</h2>
                  <span className="text-xs uppercase tracking-wide text-muted">
                    {video.status.replaceAll("_", " ")}
                  </span>
                </div>
              </Link>
            ))
          )}
        </section>
      </div>
    </main>
  );
}

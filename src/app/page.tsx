import Link from "next/link";
import { Suspense } from "react";
import { AuthControls } from "@/components/AuthControls";
import { Button } from "@/components/ui/button";

const steps = [
  "Upload a long video",
  "Find the lines worth clipping",
  "Style captions and render 9:16",
  "Schedule the short",
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-6 py-16">
      <header className="mb-10 flex items-center justify-between gap-4">
        <p className="text-xs uppercase tracking-[0.22em] text-accent">Cutline</p>
        <div className="flex items-center gap-3">
          <Suspense
            fallback={
              <Button variant="ghost" disabled>
                Loading…
              </Button>
            }
          >
            <AuthControls />
          </Suspense>
        </div>
      </header>
      <h1 className="mt-4 max-w-2xl text-5xl font-semibold tracking-tight">
        Long videos in. Vertical shorts out.
      </h1>
      <p className="mt-4 max-w-xl text-lg text-muted">
        Upload a podcast or webinar, keep the moments that can travel, burn in
        captions, and put the result on the calendar.
      </p>
      <div className="mt-8 flex gap-3">
        <Button asChild>
          <Link href="/sign-up">Start a project</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/sign-in">Sign in</Link>
        </Button>
      </div>
      <ol className="mt-14 grid gap-3 sm:grid-cols-2">
        {steps.map((step, index) => (
          <li
            key={step}
            className="rounded-3xl border border-line bg-card px-5 py-4 text-sm"
          >
            <span className="mr-3 text-accent">0{index + 1}</span>
            {step}
          </li>
        ))}
      </ol>
    </main>
  );
}

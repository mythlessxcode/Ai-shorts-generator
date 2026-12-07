import { SignUp } from "@clerk/nextjs";
import Link from "next/link";
import { Suspense } from "react";

export default function SignUpPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16">
      <Suspense fallback={<p className="text-sm text-muted">Loading sign up…</p>}>
        <SignUp />
      </Suspense>
      <Link href="/sign-in" className="text-sm text-muted">
        Already have an account
      </Link>
    </main>
  );
}

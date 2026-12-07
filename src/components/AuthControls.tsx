"use client";

import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function AuthControls() {
  return (
    <>
      <Show when="signed-out">
        <SignInButton mode="modal">
          <Button type="button" variant="ghost">
            Sign in
          </Button>
        </SignInButton>
        <SignUpButton mode="modal">
          <Button type="button">Start a project</Button>
        </SignUpButton>
      </Show>
      <Show when="signed-in">
        <Button asChild variant="ghost">
          <Link href="/dashboard">Library</Link>
        </Button>
        <UserButton />
      </Show>
    </>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    await fetch("/api/dev/session", { method: "DELETE" });
    router.push("/");
    router.refresh();
  }

  return (
    <Button type="button" variant="ghost" onClick={signOut} disabled={pending}>
      Sign out
    </Button>
  );
}

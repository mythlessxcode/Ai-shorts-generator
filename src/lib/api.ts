import { NextResponse } from "next/server";
import { getCurrentUser } from "./auth";
import { protectRequest } from "./rate-limit";
import type { User } from "@/db/schema";

export function parsePositiveIntId(raw: string | null | undefined) {
  if (!raw || !/^\d+$/.test(raw)) {
    return null;
  }
  const value = Number(raw);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

export async function guardMutation(request: Request) {
  const limit = await protectRequest(request);
  if (!limit.ok) {
    return {
      user: null,
      error: NextResponse.json({ error: "Too many requests" }, { status: 429 }),
    };
  }

  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  return { user: user as User, error: null };
}

import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { isClerkConfigured } from "@/lib/env";
import { DEV_SESSION_COOKIE, devClerkId } from "@/lib/session";

const bodySchema = z.object({
  email: z.email(),
  name: z.string().trim().min(1).max(80).optional(),
});

export async function POST(request: Request) {
  if (isClerkConfigured()) {
    return NextResponse.json(
      { error: "Dev sign-in is disabled while Clerk is configured." },
      { status: 404 },
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const clerkId = devClerkId(email);
  const existing = await db.query.users.findFirst({
    where: eq(users.clerkId, clerkId),
  });

  if (!existing) {
    await db.insert(users).values({
      clerkId,
      email,
      name: parsed.data.name?.trim() || email.split("@")[0],
    });
  } else if (parsed.data.name?.trim()) {
    await db
      .update(users)
      .set({ name: parsed.data.name.trim() })
      .where(eq(users.clerkId, clerkId));
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(DEV_SESSION_COOKIE, clerkId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(DEV_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}

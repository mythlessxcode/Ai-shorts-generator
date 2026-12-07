import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { socialAccounts } from "@/db/schema";
import { guardMutation } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { socialPlatforms } from "@/lib/platforms";

const bodySchema = z.object({
  platform: z.enum(socialPlatforms),
  displayName: z.string().trim().min(1).max(80),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const accounts = await db
    .select()
    .from(socialAccounts)
    .where(eq(socialAccounts.userId, user.clerkId));
  return NextResponse.json(accounts);
}

export async function POST(request: Request) {
  const guard = await guardMutation(request);
  if (guard.error) return guard.error;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Choose a platform and a name." }, { status: 400 });
  }

  const [account] = await db
    .insert(socialAccounts)
    .values({
      userId: guard.user.clerkId,
      platform: parsed.data.platform,
      displayName: parsed.data.displayName,
    })
    .onConflictDoUpdate({
      target: [socialAccounts.userId, socialAccounts.platform],
      set: { displayName: parsed.data.displayName },
    })
    .returning();

  return NextResponse.json(account);
}

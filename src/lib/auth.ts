import { eq } from "drizzle-orm";
import { auth, currentUser } from "@clerk/nextjs/server";
import { db } from "@/db";
import { users, type User } from "@/db/schema";

export async function getCurrentUser(): Promise<User | null> {
  const { userId } = await auth();
  if (!userId) return null;

  const existing = await db.query.users.findFirst({
    where: eq(users.clerkId, userId),
  });
  if (existing) return existing;

  const clerkUser = await currentUser();
  const email =
    clerkUser?.emailAddresses[0]?.emailAddress ?? `${userId}@users.local`;
  const [created] = await db
    .insert(users)
    .values({
      clerkId: userId,
      email,
      name: clerkUser?.fullName ?? clerkUser?.username ?? "Creator",
    })
    .returning();
  return created;
}

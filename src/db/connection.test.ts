import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "./index";
import { users } from "./schema";

const clerkId = `phase1-${Date.now()}`;

describe("database connection", () => {
  afterAll(async () => {
    await db.delete(users).where(eq(users.clerkId, clerkId));
  });

  it("inserts and reads a user", async () => {
    const [created] = await db
      .insert(users)
      .values({
        clerkId,
        email: `${clerkId}@example.com`,
        name: "Phase One",
      })
      .returning();

    const found = await db.query.users.findFirst({
      where: eq(users.clerkId, clerkId),
    });

    expect(created.credits).toBe(5);
    expect(found?.email).toBe(`${clerkId}@example.com`);
  });
});

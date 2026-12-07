import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { protectRequest } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const guard = await protectRequest(request);
  if (!guard.ok) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({
    id: user.id,
    email: user.email,
    name: user.name,
    credits: user.credits,
    limiter: guard.limiter,
  });
}

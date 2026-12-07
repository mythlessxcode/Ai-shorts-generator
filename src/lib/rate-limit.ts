import arcjet, { detectBot, shield, tokenBucket } from "@arcjet/next";
import { isArcjetConfigured } from "./env";

export type Bucket = {
  tokens: number;
  updatedAt: number;
};

export type TokenBucketOptions = {
  capacity: number;
  refillRate: number;
  intervalMs: number;
  cost?: number;
};

export function consumeToken(
  buckets: Map<string, Bucket>,
  key: string,
  now: number,
  options: TokenBucketOptions,
) {
  const cost = options.cost ?? 1;
  const current = buckets.get(key) ?? {
    tokens: options.capacity,
    updatedAt: now,
  };
  const elapsed = Math.max(0, now - current.updatedAt);
  const intervals = Math.floor(elapsed / options.intervalMs);
  const refilled = intervals * options.refillRate;
  const tokens = Math.min(options.capacity, current.tokens + refilled);
  const updatedAt =
    intervals > 0
      ? current.updatedAt + intervals * options.intervalMs
      : current.updatedAt;

  if (tokens < cost) {
    buckets.set(key, { tokens, updatedAt });
    return { ok: false as const, remaining: tokens };
  }

  const remaining = tokens - cost;
  buckets.set(key, { tokens: remaining, updatedAt });
  return { ok: true as const, remaining };
}

const localBuckets = new Map<string, Bucket>();

const localPolicy: TokenBucketOptions = {
  capacity: 10,
  refillRate: 5,
  intervalMs: 10_000,
};

function arcjetClient() {
  const key = process.env.ARCJET_KEY;
  if (!key) {
    throw new Error("ARCJET_KEY is not set");
  }

  return arcjet({
    key,
    rules: [
      shield({ mode: "LIVE" }),
      detectBot({
        mode: "LIVE",
        allow: ["CATEGORY:SEARCH_ENGINE"],
      }),
      tokenBucket({
        mode: "LIVE",
        refillRate: 5,
        interval: "10s",
        capacity: 10,
      }),
    ],
  });
}

let aj: ReturnType<typeof arcjetClient> | null = null;

export async function protectRequest(request: Request) {
  if (isArcjetConfigured()) {
    aj ??= arcjetClient();
    const decision = await aj.protect(request, { requested: 1 });
    if (decision.isDenied()) {
      return { ok: false as const, limiter: "arcjet" as const };
    }
    return { ok: true as const, limiter: "arcjet" as const };
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const result = consumeToken(localBuckets, ip, Date.now(), localPolicy);
  return { ...result, limiter: "local" as const };
}

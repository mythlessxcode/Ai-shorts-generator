import { describe, expect, it } from "vitest";
import { consumeToken, type Bucket } from "./rate-limit";

describe("consumeToken", () => {
  it("allows a burst up to capacity and then denies", () => {
    const buckets = new Map<string, Bucket>();
    const options = { capacity: 3, refillRate: 1, intervalMs: 10_000 };

    expect(consumeToken(buckets, "ip", 0, options).ok).toBe(true);
    expect(consumeToken(buckets, "ip", 0, options).ok).toBe(true);
    expect(consumeToken(buckets, "ip", 0, options).remaining).toBe(0);
    expect(consumeToken(buckets, "ip", 1_000, options).ok).toBe(false);
  });

  it("refills on the interval without exceeding capacity", () => {
    const buckets = new Map<string, Bucket>();
    const options = { capacity: 2, refillRate: 2, intervalMs: 10_000 };

    consumeToken(buckets, "ip", 0, options);
    consumeToken(buckets, "ip", 0, options);
    const refilled = consumeToken(buckets, "ip", 10_000, options);

    expect(refilled.ok).toBe(true);
    expect(refilled.remaining).toBe(1);
  });
});

import { describe, expect, it } from "vitest";
import { parsePositiveIntId } from "./api";

describe("parsePositiveIntId", () => {
  it("parses positive integers and rejects invalid ids", () => {
    expect(parsePositiveIntId("42")).toBe(42);
    expect(parsePositiveIntId("0")).toBeNull();
    expect(parsePositiveIntId("-3")).toBeNull();
    expect(parsePositiveIntId("1.5")).toBeNull();
    expect(parsePositiveIntId("abc")).toBeNull();
    expect(parsePositiveIntId("")).toBeNull();
    expect(parsePositiveIntId(null)).toBeNull();
  });
});

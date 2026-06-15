import { describe, expect, it } from "vitest";
// Helper under test: a pure function that performs the Origin allowlist check.
// Extracted from the route handler so it is unit-testable.
import { isOriginAllowedForPublicPost } from "../analytics";

describe("isOriginAllowedForPublicPost", () => {
  it("allows when Origin header is absent (fail-open for public endpoint)", () => {
    expect(isOriginAllowedForPublicPost("")).toBe(true);
    expect(isOriginAllowedForPublicPost(undefined)).toBe(true);
    expect(isOriginAllowedForPublicPost(null)).toBe(true);
  });

  it("allows same-site origins", () => {
    expect(isOriginAllowedForPublicPost("https://ngesti-dharma.com")).toBe(true);
    expect(
      isOriginAllowedForPublicPost("https://ngesti-dharma.workers.dev/blog"),
    ).toBe(true);
    expect(isOriginAllowedForPublicPost("http://localhost:3002")).toBe(true);
    expect(isOriginAllowedForPublicPost("http://127.0.0.1:3002")).toBe(true);
  });

  it("rejects foreign origins", () => {
    expect(isOriginAllowedForPublicPost("https://evil.com")).toBe(false);
    expect(
      isOriginAllowedForPublicPost("https://ngesti-dharma.com.evil.com"),
    ).toBe(false);
  });

  it("rejects malformed origin strings", () => {
    expect(isOriginAllowedForPublicPost("not-a-url")).toBe(false);
  });
});

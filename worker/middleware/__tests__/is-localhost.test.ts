import { describe, expect, it } from "vitest";
import { isLocalhost } from "../auth";

// Minimal Context stub: only c.req.url is read.
function makeCtx(url: string) {
  return { req: { url } } as unknown as Parameters<typeof isLocalhost>[0];
}

describe("isLocalhost", () => {
  it("returns true for localhost", () => {
    expect(isLocalhost(makeCtx("http://localhost:3002/foo"))).toBe(true);
  });

  it("returns true for 127.0.0.1", () => {
    expect(isLocalhost(makeCtx("http://127.0.0.1:3002/foo"))).toBe(true);
  });

  it("returns true for [::1] (IPv6 loopback)", () => {
    expect(isLocalhost(makeCtx("http://[::1]:3002/foo"))).toBe(true);
  });

  it("returns false for production domain", () => {
    expect(isLocalhost(makeCtx("https://ngesti-dharma.com/"))).toBe(false);
  });

  it("returns false for evil lookalike (exact match prevents substring bypass)", () => {
    // Anti-pattern being fixed: substring .includes("localhost") would match this.
    expect(isLocalhost(makeCtx("https://localhost.evil.com/"))).toBe(false);
    expect(isLocalhost(makeCtx("https://evil-localhost.com/"))).toBe(false);
  });
});

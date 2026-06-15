// @vitest-environment node
// This test reads files + uses node:crypto via the helper, so it needs the
// Node environment (the default happy-dom env externalizes node builtins).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { computeBeaconHash } from "../../scripts/csp-hash.mjs";

// Drift detection: the inline beacon <script> hash baked into SPA_CSP
// (worker/index.ts) must match the hash computed from index.html. Catches
// both directions of regression — index.html edited without regen, or the
// helper accidentally hashing the wrong <script> block.

const repoRoot = resolve(__dirname, "../../");
const indexHtml = readFileSync(resolve(repoRoot, "index.html"), "utf8");
const workerIndex = readFileSync(
	resolve(repoRoot, "worker/index.ts"),
	"utf8",
);

describe("CSP beacon hash drift detection", () => {
	it("computes a hash for the inline beacon script", () => {
		// Throws if the beacon (client-errors sentinel) is missing or malformed.
		const hash = computeBeaconHash(indexHtml);
		expect(hash).toMatch(/^sha256-[A-Za-z0-9+/]+={0,2}$/);
	});

	it("hash matches the sha256 token in SPA_CSP (worker/index.ts)", () => {
		const computed = computeBeaconHash(indexHtml);
		// Extract all sha256 tokens from script-src. The beacon hash is one of
		// them; assert our computed value is present so a stale/renamed constant
		// is caught regardless of how script-src is formatted.
		const cspHashes =
			workerIndex.match(/sha256-[A-Za-z0-9+/]+={0,2}/g) ?? [];
		expect(
			cspHashes.length,
			"SPA_CSP must contain at least one sha256 token",
		).toBeGreaterThan(0);
		expect(cspHashes, `expected ${computed} in SPA_CSP`).toContain(computed);
	});

	it("fails loudly (throws) if beacon sentinel is removed from index.html", () => {
		// If someone strips the client-errors beacon, computeBeaconHash must NOT
		// silently hash a different <script> block — it must throw.
		const tampered = indexHtml.replace("client-errors", "x".repeat(13));
		expect(() => computeBeaconHash(tampered)).toThrow();
	});
});

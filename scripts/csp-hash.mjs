// Regenerate CSP 'sha256-...' hash for the inline beacon script in index.html.
// Usage: node scripts/csp-hash.mjs
// Print the hash; copy into SPA_CSP at worker/index.ts (script-src).
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

// The inline error-reporter is the only plain <script> block that POSTs to
// /api/client-errors. Matching on this content (not on "first <script> block")
// keeps the hash stable even if other inline <script> blocks are added before
// it later — and fails loudly if the beacon stops referencing client-errors.
const BEACON_SCRIPT_RE = /<script>([^]+?client-errors[^]+?)<\/script>/;

/**
 * Compute the CSP 'sha256-...' hash for the inline beacon script in `html`.
 * @param {string} html — contents of index.html
 * @returns {string} the hash token, e.g. "sha256-abc123=="
 * @throws if the beacon <script> block is not found
 */
export function computeBeaconHash(html) {
	const match = html.match(BEACON_SCRIPT_RE);
	if (!match) {
		throw new Error(
			"No inline beacon <script> (containing client-errors) found in index.html",
		);
	}
	return "sha256-" + createHash("sha256").update(match[1]).digest("base64");
}

// CLI entry — only runs when invoked directly, not when imported by tests.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const html = readFileSync("index.html", "utf8");
	try {
		console.log(computeBeaconHash(html));
	} catch (err) {
		console.error(err.message);
		process.exit(1);
	}
}

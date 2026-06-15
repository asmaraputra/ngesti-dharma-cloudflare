// Regenerate CSP 'sha256-...' hash for the inline beacon script in index.html.
// Usage: node scripts/csp-hash.mjs
// Print the hash; copy into SPA_CSP at worker/index.ts (script-src).
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

// The inline error-reporter is the only plain <script> block that POSTs to
// /api/client-errors. We match all <script>...</script> blocks individually
// (without spanning across </script> boundaries), then find the one containing
// "client-errors". This stays stable even if other inline <script> blocks are
// added before it — and fails loudly if the beacon is removed.
const SCRIPT_BLOCK_RE = /<script>((?:(?!<\/script>)[\s\S])+?)<\/script>/g;

/**
 * Compute the CSP 'sha256-...' hash for the inline beacon script in `html`.
 * @param {string} html — contents of index.html
 * @returns {string} the hash token, e.g. "sha256-abc123=="
 * @throws if the beacon <script> block is not found
 */
export function computeBeaconHash(html) {
	SCRIPT_BLOCK_RE.lastIndex = 0;
	let match;
	while ((match = SCRIPT_BLOCK_RE.exec(html)) !== null) {
		if (match[1].includes("client-errors")) {
			return "sha256-" + createHash("sha256").update(match[1]).digest("base64");
		}
	}
	throw new Error(
		"No inline beacon <script> (containing client-errors) found in index.html",
	);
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

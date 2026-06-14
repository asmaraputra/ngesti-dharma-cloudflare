// Regenerate CSP 'sha256-...' hash for the inline beacon script in index.html.
// Usage: node scripts/csp-hash.mjs
// Print the hash; copy into SPA_CSP at worker/index.ts (script-src).
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const html = readFileSync("index.html", "utf8");
const match = html.match(/<script>([^]+?)<\/script>/);
if (!match) {
  console.error("No inline <script> block found in index.html");
  process.exit(1);
}
const hash = createHash("sha256").update(match[1]).digest("base64");
console.log("sha256-" + hash);

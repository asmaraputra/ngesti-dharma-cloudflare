/**
 * Shared HTML sanitization policy.
 *
 * Single source of truth for how article HTML is cleaned before it is stored.
 * Used by the Cloudflare Worker (which has no DOM) and re-usable by tests.
 *
 * The frontend additionally runs DOMPurify at render time (ArticlePage,
 * MobilePreview) as a second, DOM-aware layer. This module intentionally stays
 * regex-based so it can run in the Workers runtime where `window`/`document`
 * do not exist.
 */

/**
 * Basic HTML sanitization for rich text content.
 *
 * Strategy: repeatedly strip dangerous constructs until the string is stable.
 * A single pass is bypassable — e.g. `javajavascript:` collapses to
 * `javascript:` after one replacement. Looping to a fixed point closes that
 * class of mutation attacks.
 *
 * Note: regex-based sanitization is defense-in-depth, not a guarantee. Always
 * pair with a DOM-aware sanitizer (DOMPurify) on the render path.
 */
export function sanitizeHtml(html: string): string {
	if (typeof html !== "string") return "";

	let prev: string;
	let out = html;
	do {
		prev = out;
		out = out
			// Remove dangerous element pairs (script/iframe/style/form/object/embed)
			.replace(
				/<\s*(script|iframe|style|form|object|embed)\b[\s\S]*?<\s*\/\s*\1\s*>/gi,
				"",
			)
			// Remove stray/self-closing dangerous open tags
			.replace(/<\s*\/?\s*(script|iframe|object|embed)\b[^>]*>/gi, "")
			// Remove inline event handlers: quoted, single-quoted, or unquoted values
			.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
			// Neutralize javascript: URLs, including whitespace-obfuscated forms
			// (browsers ignore tabs/newlines inside the scheme). Loop catches
			// nested variants like "javajavascript:".
			.replace(/j\s*a\s*v\s*a\s*s\s*c\s*r\s*i\s*p\s*t\s*:/gi, "");
	} while (out !== prev);

	return out;
}

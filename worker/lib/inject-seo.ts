/**
 * Server-side meta injection for SPA index.html.
 *
 * Uses Cloudflare's HTMLRewriter to mutate the existing <title>,
 * <meta name="description">, and inject OG/Twitter/canonical tags.
 */
import type { SeoMeta } from "./seo-meta";

function escapeHtmlAttribute(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/"/g, "&quot;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;");
}

function escapeHtmlText(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;");
}

/**
 * Apply meta injection to an HTML response.
 * Caller is responsible for setting Cache-Control header (we don't touch headers here).
 */
export function injectSeoMeta(response: Response, meta: SeoMeta): Response {
	const e = escapeHtmlAttribute;
	const t = escapeHtmlText;

	// Tags injected at end of <head>. Keys deduplicate any client-side adds.
	const ogBlock = [
		`<link rel="canonical" href="${e(meta.canonical)}">`,
		`<meta property="og:title" content="${e(meta.title)}">`,
		`<meta property="og:description" content="${e(meta.description)}">`,
		`<meta property="og:type" content="${e(meta.ogType)}">`,
		`<meta property="og:url" content="${e(meta.canonical)}">`,
		`<meta property="og:image" content="${e(meta.ogImage)}">`,
		`<meta property="og:image:alt" content="${e(meta.ogImageAlt)}">`,
		`<meta property="og:site_name" content="Pura Ngesti Dharma">`,
		`<meta property="og:locale" content="id_ID">`,
		`<meta name="twitter:card" content="summary_large_image">`,
		`<meta name="twitter:title" content="${e(meta.title)}">`,
		`<meta name="twitter:description" content="${e(meta.description)}">`,
		`<meta name="twitter:image" content="${e(meta.ogImage)}">`,
		`<meta name="twitter:image:alt" content="${e(meta.ogImageAlt)}">`,
		meta.noindex
			? `<meta name="robots" content="noindex, nofollow">`
			: `<meta name="robots" content="index, follow">`,
	].join("\n    ");

	let titleReplaced = false;
	let descriptionReplaced = false;

	const rewriter = new HTMLRewriter()
		.on("title", {
			element(el) {
				if (titleReplaced) return;
				titleReplaced = true;
				el.setInnerContent(t(meta.title));
			},
		})
		.on('meta[name="description"]', {
			element(el) {
				if (descriptionReplaced) return;
				descriptionReplaced = true;
				el.setAttribute("content", meta.description);
			},
		})
		.on("head", {
			element(el) {
				el.append(`\n    ${ogBlock}\n  `, { html: true });
			},
		});

	return rewriter.transform(response);
}

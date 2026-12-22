/**
 * Server-side meta injection for SPA index.html.
 *
 * Uses Cloudflare's HTMLRewriter to mutate the existing <title>,
 * <meta name="description">, inject OG/Twitter/canonical tags + JSON-LD,
 * and fill #root with crawlable body (H1, copy, nav links, image alt)
 * for bots that do not execute JavaScript.
 */
import type { SeoMeta } from "./seo-meta";
import { serializeJsonLd } from "./json-ld";
import { SITE_NAME, SITE_URL, TITLE_SUFFIX } from "./seo-constants";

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

/** Visible H1 for crawlers: home keeps site name; others drop title suffix. */
export function crawlableHeading(meta: SeoMeta): string {
	if (meta.canonical === `${SITE_URL}/` || meta.canonical === SITE_URL) {
		return SITE_NAME;
	}
	const suffix = TITLE_SUFFIX;
	if (meta.title.endsWith(suffix)) {
		return meta.title.slice(0, -suffix.length).trim() || meta.title;
	}
	return meta.title;
}

/**
 * Static shell inside #root. React createRoot replaces it on mount.
 * Anchor labels match DESIGN.md § Anchor Text.
 */
export function buildCrawlableShellHtml(meta: SeoMeta): string {
	const e = escapeHtmlAttribute;
	const t = escapeHtmlText;
	const h1 = crawlableHeading(meta);
	const extra =
		"Pura Ngesti Dharma Sumberjo, Banyuwangi, Jawa Timur adalah tempat suci umat Hindu untuk upacara, pembelajaran Dharma, dan komunitas spiritual.";

	const isHome =
		meta.canonical === `${SITE_URL}/` || meta.canonical === SITE_URL;
	const shellImage = isHome
		? `<img id="hero-lcp" fetchpriority="high" src="${SITE_URL}/body/hero-bgn/hero-pura-ngestidharma.avif" alt="${e(meta.ogImageAlt)}" width="768" height="512" style="max-width:100%;height:auto;border-radius:0.5rem">`
		: `<img src="${e(meta.ogImage)}" alt="${e(meta.ogImageAlt)}" width="1200" height="630" style="max-width:100%;height:auto;border-radius:0.5rem">`;

	return [
		`<main id="seo-crawl-content" style="padding:1.5rem 1rem 3rem;max-width:42rem;margin:0 auto;font-family:Montserrat,Arial,sans-serif;color:#262626;background:#ffffff">`,
		`<h1 style="font-size:1.75rem;line-height:1.2;margin:0 0 0.75rem">${t(h1)}</h1>`,
		`<p style="margin:0 0 0.75rem;line-height:1.55">${t(meta.description)}</p>`,
		`<p style="margin:0 0 1.25rem;line-height:1.55">${t(extra)}</p>`,
		`<nav aria-label="Navigasi utama" style="display:flex;flex-wrap:wrap;gap:0.75rem 1rem;margin-bottom:1.25rem">`,
		`<a href="/">Home</a>`,
		`<a href="/blog">Blog</a>`,
		`<a href="/gallery">Gallery</a>`,
		`<a href="/buku">Buku</a>`,
		`<a href="/about">About</a>`,
		`</nav>`,
		shellImage,
		`</main>`,
	].join("");
}

/**
 * Apply meta injection to an HTML response.
 * Caller is responsible for setting Cache-Control header (we don't touch headers here).
 */
export function injectSeoMeta(response: Response, meta: SeoMeta): Response {
	const e = escapeHtmlAttribute;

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
	];

	if (meta.jsonLd && meta.jsonLd.length > 0) {
		for (const block of meta.jsonLd) {
			ogBlock.push(
				`<script type="application/ld+json">${serializeJsonLd(block)}</script>`,
			);
		}
	}

	const headAppend = ogBlock.join("\n    ");
	const crawlShell = buildCrawlableShellHtml(meta);

	let titleReplaced = false;
	let descriptionReplaced = false;
	let rootFilled = false;

	const rewriter = new HTMLRewriter()
		.on("title", {
			element(el) {
				if (titleReplaced) return;
				titleReplaced = true;
				// setInnerContent already escapes text — do not pre-escape (& → &amp;amp;).
				el.setInnerContent(meta.title);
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
				el.append(`\n    ${headAppend}\n  `, { html: true });
			},
		})
		.on("#root", {
			element(el) {
				if (rootFilled) return;
				rootFilled = true;
				el.setInnerContent(crawlShell, { html: true });
			},
		})
		// LCP prepaint image: empty alt fails dumb SEO audits; meaningful alt is fine
		// until HomeHeroSection removes the node after mount.
		.on("#hero-lcp", {
			element(el) {
				el.setAttribute("alt", meta.ogImageAlt || SITE_NAME);
				el.removeAttribute("aria-hidden");
			},
		});

	return rewriter.transform(response);
}

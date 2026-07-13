/**
 * Server-side JSON-LD factories for SSR injection into SPA index.html.
 * Mirrors src/lib/structured-data.ts so bots that skip JS still see schema.
 *
 * Imports constants only (not seo-meta) to avoid circular init of PUBLISHER_REF.
 */
import {
	DEFAULT_OG_IMAGE,
	SITE_NAME,
	SITE_URL,
} from "./seo-constants";

const PUBLISHER_REF = `${SITE_URL}/#organization`;

export function organizationJsonLd() {
	return {
		"@context": "https://schema.org",
		"@type": ["Organization", "PlaceOfWorship"],
		"@id": PUBLISHER_REF,
		name: SITE_NAME,
		url: `${SITE_URL}/`,
		logo: {
			"@type": "ImageObject",
			url: `${SITE_URL}/android-chrome-512x512.png`,
		},
		image: DEFAULT_OG_IMAGE,
		description:
			"Pura Ngesti Dharma Sumberjo - tempat suci umat Hindu di Banyuwangi, Jawa Timur, sejak 1980.",
		address: {
			"@type": "PostalAddress",
			addressLocality: "Sumberjo",
			addressRegion: "Banyuwangi, Jawa Timur",
			addressCountry: "ID",
		},
		religion: "Hindu",
		inLanguage: "id",
	};
}

export function articleJsonLd(input: {
	title: string;
	slug: string;
	excerpt: string;
	imageUrl: string;
	author: string;
	datePublished: string;
	dateModified?: string;
}) {
	const url = `${SITE_URL}/blog/${input.slug}`;
	return {
		"@context": "https://schema.org",
		"@type": "BlogPosting",
		headline: input.title,
		description: input.excerpt,
		image: input.imageUrl,
		author: {
			"@type": "Person",
			name: input.author,
		},
		publisher: { "@id": PUBLISHER_REF },
		datePublished: input.datePublished,
		dateModified: input.dateModified ?? input.datePublished,
		mainEntityOfPage: {
			"@type": "WebPage",
			"@id": url,
		},
		url,
		inLanguage: "id",
	};
}

export function bookJsonLd(input: {
	title: string;
	slug: string;
	coverUrl: string;
	author?: string | null;
	description?: string | null;
	pageCount?: number | null;
	year?: number | null;
}) {
	const url = `${SITE_URL}/buku/${input.slug}`;
	const schema: Record<string, unknown> = {
		"@context": "https://schema.org",
		"@type": "Book",
		name: input.title,
		image: input.coverUrl,
		url,
		inLanguage: "id",
		publisher: { "@id": PUBLISHER_REF },
	};
	if (input.author) {
		schema.author = { "@type": "Person", name: input.author };
	}
	if (input.description) {
		schema.description = input.description;
	}
	if (input.pageCount) {
		schema.numberOfPages = input.pageCount;
	}
	if (input.year) {
		schema.datePublished = String(input.year);
	}
	return schema;
}

export function breadcrumbJsonLd(
	items: Array<{ name: string; path: string }>,
) {
	return {
		"@context": "https://schema.org",
		"@type": "BreadcrumbList",
		itemListElement: items.map((item, index) => ({
			"@type": "ListItem",
			position: index + 1,
			name: item.name,
			item:
				item.path === "/"
					? `${SITE_URL}/`
					: `${SITE_URL}${item.path.startsWith("/") ? item.path : `/${item.path}`}`,
		})),
	};
}

/** Escape `<` so user-controlled JSON cannot break out of the script tag. */
export function serializeJsonLd(block: object): string {
	return JSON.stringify(block).replace(/</g, "\\u003c");
}

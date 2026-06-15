/**
 * JSON-LD structured data factories.
 *
 * Each function returns a schema.org-compliant object that can be
 * serialized via JSON.stringify and injected as
 * <script type="application/ld+json">.
 */
import { SITE_NAME, SITE_URL, DEFAULT_OG_IMAGE } from "./seo-config";

interface ArticleSchemaInput {
	title: string;
	slug: string;
	excerpt: string;
	imageUrl: string;
	author: string;
	datePublished: string;
	dateModified?: string;
}

interface BookSchemaInput {
	title: string;
	slug: string;
	coverUrl: string;
	author?: string;
	description?: string;
	pageCount?: number;
	year?: number;
}

interface BreadcrumbItem {
	name: string;
	path: string;
}

const PUBLISHER_REF = `${SITE_URL}/#organization`;

/**
 * Site-wide Organization + PlaceOfWorship schema. Inject once on HomePage.
 */
export function organizationSchema() {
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

/**
 * BlogPosting / Article schema for an individual article.
 */
export function articleSchema(input: ArticleSchemaInput) {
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

/**
 * Book schema for an individual book.
 */
export function bookSchema(input: BookSchemaInput) {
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

/**
 * BreadcrumbList schema. Pass an ordered array starting from "Beranda".
 *
 *   breadcrumbSchema([
 *     { name: "Beranda", path: "/" },
 *     { name: "Blog", path: "/blog" },
 *     { name: article.title, path: `/blog/${article.slug}` },
 *   ])
 */
export function breadcrumbSchema(items: BreadcrumbItem[]) {
	return {
		"@context": "https://schema.org",
		"@type": "BreadcrumbList",
		itemListElement: items.map((item, idx) => ({
			"@type": "ListItem",
			position: idx + 1,
			name: item.name,
			item: `${SITE_URL}${item.path === "/" ? "/" : item.path.replace(/\/+$/, "")}`,
		})),
	};
}

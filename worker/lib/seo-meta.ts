/**
 * Server-side SEO meta resolver.
 *
 * Maps a request URL pathname → meta payload (title, description, canonical, OG image).
 * Used by inject-seo.ts to rewrite the SPA's index.html before responding to crawlers
 * and social-card scrapers that don't execute JavaScript.
 */
import type { Env } from "../core-utils";
import {
	articleJsonLd,
	bookJsonLd,
	breadcrumbJsonLd,
	organizationJsonLd,
} from "./json-ld";
import {
	buildPageTitle,
	clampMetaText,
	META_DESC_MAX,
	META_TITLE_MAX,
} from "./meta-text";

export const SITE_URL = "https://ngesti-dharma.com";
export const SITE_NAME = "Pura Ngesti Dharma";
const TITLE_SUFFIX = " - Pura Ngesti Dharma";
const DEFAULT_DESCRIPTION =
	"Pura Ngesti Dharma Sumberjo - Tempat suci umat Hindu di Banyuwangi, Jawa Timur. Temukan kedamaian, pelajari tradisi, dan jadilah bagian dari komunitas kami.";
const DEFAULT_OG_IMAGE =
	"https://img.ngesti-dharma.com/body/Sunrise-NgestiDharma.webp";

export interface SeoMeta {
	title: string;
	description: string;
	canonical: string;
	ogType: "website" | "article" | "book";
	ogImage: string;
	ogImageAlt: string;
	noindex: boolean;
	/** Suggested Cache-Control header for the HTML response. */
	cacheControl: string;
	/** Optional JSON-LD blocks injected as <script type="application/ld+json">. */
	jsonLd?: object[];
}

const STATIC_ROUTE_CACHE = "public, max-age=3600, stale-while-revalidate=86400";
const DYNAMIC_ROUTE_CACHE = "public, max-age=300, stale-while-revalidate=3600";

function buildCanonical(path: string): string {
	if (!path || path === "/") return `${SITE_URL}/`;
	const cleaned = path.startsWith("/") ? path : `/${path}`;
	const noTrailing = cleaned.length > 1 ? cleaned.replace(/\/+$/, "") : cleaned;
	return `${SITE_URL}${noTrailing}`;
}

function finalizeMeta(meta: SeoMeta): SeoMeta {
	return {
		...meta,
		title: clampMetaText(meta.title, META_TITLE_MAX),
		description: clampMetaText(meta.description, META_DESC_MAX),
	};
}

function defaultMeta(path: string, overrides: Partial<SeoMeta> = {}): SeoMeta {
	return finalizeMeta({
		title: SITE_NAME,
		description: DEFAULT_DESCRIPTION,
		canonical: buildCanonical(path),
		ogType: "website",
		ogImage: DEFAULT_OG_IMAGE,
		ogImageAlt: SITE_NAME,
		noindex: false,
		cacheControl: STATIC_ROUTE_CACHE,
		...overrides,
	});
}

interface ArticleRow {
	title: string;
	excerpt: string;
	imageUrl: string;
	author: string;
	date: string;
	updated_at: string | null;
}

interface BookRow {
	title: string;
	description: string | null;
	coverKey: string | null;
	author: string | null;
	pageCount: number | null;
	year: number | null;
}

/**
 * Resolve meta for a given pathname. May query D1 for dynamic routes.
 * Returns null if the path should NOT be injected (e.g. /admin, /api, asset paths).
 */
export async function resolveSeoMeta(
	pathname: string,
	env: Env,
	r2PublicUrl?: string,
): Promise<SeoMeta | null> {
	// Skip admin, API, and asset paths
	if (
		pathname.startsWith("/admin") ||
		pathname.startsWith("/api") ||
		pathname.startsWith("/assets/") ||
		/\.[a-z0-9]+$/i.test(pathname)
	) {
		return null;
	}

	const path = pathname.replace(/\/+$/, "") || "/";

	// Static routes
	if (path === "/") {
		return defaultMeta(path, {
			title: "Pura Ngesti Dharma - Tempat Suci Spiritual",
			jsonLd: [organizationJsonLd()],
		});
	}
	if (path === "/blog") {
		return defaultMeta(path, {
			title: buildPageTitle("Blog & Artikel", TITLE_SUFFIX),
			description:
				"Kumpulan artikel tentang ajaran Hindu, tradisi, ritual, dan kehidupan spiritual di Pura Ngesti Dharma Sumberjo, Banyuwangi. Baca wawasan terbaru.",
		});
	}
	if (path === "/buku") {
		return defaultMeta(path, {
			title: buildPageTitle("Perpustakaan Buku Dharma", TITLE_SUFFIX),
			description:
				"Koleksi buku digital ajaran Hindu — baca online atau simpan offline. Mantra, doa, dan pustaka Dharma dari Pura Ngesti Dharma Banyuwangi.",
		});
	}
	if (path === "/buku/offline") {
		return defaultMeta(path, {
			title: buildPageTitle("Buku Tersimpan Offline", TITLE_SUFFIX),
			description:
				"Daftar buku digital Pura Ngesti Dharma yang sudah Anda simpan untuk dibaca tanpa koneksi internet.",
			noindex: true,
		});
	}
	if (path === "/gallery") {
		return defaultMeta(path, {
			title: buildPageTitle("Galeri Foto", TITLE_SUFFIX),
			description:
				"Koleksi foto upacara, arsitektur, dan keindahan Pura Ngesti Dharma Sumberjo, Banyuwangi — dokumentasi visual kegiatan dan tempat suci.",
		});
	}
	if (path === "/about") {
		return defaultMeta(path, {
			title: buildPageTitle("Tentang Kami", TITLE_SUFFIX),
			description:
				"Sejarah, visi misi, dan nilai-nilai Pura Ngesti Dharma Sumberjo, Banyuwangi - tempat suci umat Hindu yang menjadi pusat spiritual komunitas sejak 1980.",
		});
	}
	if (path === "/privacy") {
		return defaultMeta(path, {
			title: buildPageTitle("Kebijakan Privasi", TITLE_SUFFIX),
			description:
				"Informasi tentang data yang diproses di situs Pura Ngesti Dharma: kunjungan, komentar Disqus, login admin, dan penyimpanan offline di perangkat.",
			noindex: false,
		});
	}

	// Dynamic: /blog/:slug
	const blogMatch = path.match(/^\/blog\/([a-z0-9-]+)$/i);
	if (blogMatch) {
		const slug = blogMatch[1];
		try {
			const row = await env.DB.prepare(
				"SELECT title, excerpt, imageUrl, author, date, updated_at FROM articles WHERE slug = ? AND (status = 'published' OR status IS NULL)",
			)
				.bind(slug)
				.first<ArticleRow>();
			if (row) {
				const imageUrl = row.imageUrl || DEFAULT_OG_IMAGE;
				const datePublished = row.date;
				const dateModified = row.updated_at ?? row.date;
				return defaultMeta(path, {
					title: buildPageTitle(row.title, TITLE_SUFFIX),
					description: row.excerpt,
					ogType: "article",
					ogImage: imageUrl,
					ogImageAlt: row.title,
					cacheControl: DYNAMIC_ROUTE_CACHE,
					jsonLd: [
						articleJsonLd({
							title: row.title,
							slug,
							excerpt: clampMetaText(row.excerpt, META_DESC_MAX),
							imageUrl,
							author: row.author || SITE_NAME,
							datePublished,
							dateModified,
						}),
						breadcrumbJsonLd([
							{ name: "Beranda", path: "/" },
							{ name: "Blog", path: "/blog" },
							{ name: row.title, path: `/blog/${slug}` },
						]),
					],
				});
			}
		} catch (error) {
			console.error("[SEO META] article query failed", error);
			// DB error: keep indexable shell so client can still recover
			return defaultMeta(path, { cacheControl: DYNAMIC_ROUTE_CACHE });
		}
		return notFoundMeta(path);
	}

	// Dynamic: /buku/:slug
	const bookMatch = path.match(/^\/buku\/([a-z0-9-]+)$/i);
	if (bookMatch) {
		const slug = bookMatch[1];
		try {
			const row = await env.DB.prepare(
				"SELECT title, description, coverKey, author, pageCount, year FROM books WHERE slug = ? AND status = 'published'",
			)
				.bind(slug)
				.first<BookRow>();
			if (row) {
				const coverUrl = row.coverKey
					? `${r2PublicUrl ?? "https://img.ngesti-dharma.com"}/${row.coverKey}`
					: DEFAULT_OG_IMAGE;
				const description =
					row.description ??
					`Baca buku digital "${row.title}" di perpustakaan Pura Ngesti Dharma.`;
				return defaultMeta(path, {
					title: buildPageTitle(row.title, TITLE_SUFFIX),
					description,
					ogType: "book",
					ogImage: coverUrl,
					ogImageAlt: `Sampul buku ${row.title}`,
					cacheControl: DYNAMIC_ROUTE_CACHE,
					jsonLd: [
						bookJsonLd({
							title: row.title,
							slug,
							coverUrl,
							author: row.author,
							description: clampMetaText(description, META_DESC_MAX),
							pageCount: row.pageCount,
							year: row.year,
						}),
						breadcrumbJsonLd([
							{ name: "Beranda", path: "/" },
							{ name: "Buku", path: "/buku" },
							{ name: row.title, path: `/buku/${slug}` },
						]),
					],
				});
			}
		} catch (error) {
			console.error("[SEO META] book query failed", error);
			return defaultMeta(path, { cacheControl: DYNAMIC_ROUTE_CACHE });
		}
		return notFoundMeta(path);
	}

	// Unknown public path — still inject noindex 404 meta for crawlers
	return notFoundMeta(path);
}

function notFoundMeta(path: string): SeoMeta {
	return defaultMeta(path, {
		title: buildPageTitle("Halaman Tidak Ditemukan", TITLE_SUFFIX),
		description:
			"Halaman yang diminta tidak ada di situs Pura Ngesti Dharma.",
		noindex: true,
		cacheControl: "public, max-age=60, stale-while-revalidate=300",
	});
}

import { useSeoMeta, useHead } from "@unhead/react";
import type { UseHeadInput } from "unhead/types";
import {
	DEFAULT_DESCRIPTION,
	DEFAULT_LOCALE,
	DEFAULT_OG_IMAGE,
	SITE_NAME,
	TITLE_SUFFIX,
	buildCanonical,
} from "@/lib/seo-config";

interface SEOProps {
	/** Page-specific title (without site name suffix). Site name is appended automatically. */
	title?: string;
	/** Override the full title (no suffix appended). Use sparingly. */
	titleAbsolute?: string;
	description?: string;
	/** Path-only canonical (e.g. "/blog"). Site URL is prefixed automatically. */
	canonical?: string;
	/** Absolute URL to OG image. Defaults to hero image. */
	ogImage?: string;
	ogImageAlt?: string;
	ogType?: "website" | "article" | "book";
	/** Optional: ISO date for article published time. */
	articlePublishedTime?: string;
	articleModifiedTime?: string;
	/** Author name(s). unhead expects one meta tag per author. */
	articleAuthor?: string | readonly string[];
	/** Set to true to mark page as noindex (e.g. offline page). */
	noindex?: boolean;
}

/**
 * Sets per-route meta tags (title, description, canonical, OG, Twitter).
 *
 * Drop-in usage at the top of any page component:
 *
 *   <SEO title="Galeri Foto" description="..." canonical="/gallery" />
 */
export function SEO({
	title,
	titleAbsolute,
	description = DEFAULT_DESCRIPTION,
	canonical,
	ogImage = DEFAULT_OG_IMAGE,
	ogImageAlt,
	ogType = "website",
	articlePublishedTime,
	articleModifiedTime,
	articleAuthor,
	noindex = false,
}: SEOProps) {
	const fullTitle = titleAbsolute ?? (title ? `${title}${TITLE_SUFFIX}` : SITE_NAME);
	const canonicalUrl = canonical ? buildCanonical(canonical) : undefined;

	const imageAlt = ogImageAlt ?? `${SITE_NAME} - ${title ?? "Beranda"}`;
	useSeoMeta({
		title: fullTitle,
		description,
		ogTitle: fullTitle,
		ogDescription: description,
		ogType,
		ogImage,
		ogImageAlt: imageAlt,
		ogSiteName: SITE_NAME,
		ogLocale: DEFAULT_LOCALE,
		ogUrl: canonicalUrl,
		twitterCard: "summary_large_image",
		twitterTitle: fullTitle,
		twitterDescription: description,
		twitterImage: ogImage,
		twitterImageAlt: imageAlt,
		robots: noindex ? "noindex, nofollow" : "index, follow",
		articlePublishedTime,
		articleModifiedTime,
		// MetaFlat types articleAuthor as readonly string[] (one meta tag per author).
		articleAuthor: typeof articleAuthor === "string"
			? [articleAuthor]
			: articleAuthor,
	});

	// Annotated so the array literal is checked against unhead's rel-keyed
	// Link union instead of widening to a plain object array.
	const headInput: UseHeadInput = {
		link: canonicalUrl ? [{ rel: "canonical", href: canonicalUrl }] : [],
	};
	useHead(headInput);

	return null;
}

/**
 * Centralized SEO configuration constants.
 *
 * Used by the <SEO> component (src/components/SEO.tsx) and any future
 * server-side meta injection (planned in Batch 4).
 */
export const SITE_URL = "https://ngestidharma.web.id";
export const SITE_NAME = "Pura Ngesti Dharma";
export const TITLE_SUFFIX = " - Pura Ngesti Dharma";
export const DEFAULT_DESCRIPTION =
	"Pura Ngesti Dharma Sumberjo - Tempat suci umat Hindu di Banyuwangi, Jawa Timur. Temukan kedamaian, pelajari tradisi, dan jadilah bagian dari komunitas kami.";
export const DEFAULT_OG_IMAGE =
	"https://img.ngestidharma.web.id/body/hero-bgn/Sunrise-NgestiDharma.webp";
export const DEFAULT_LOCALE = "id_ID";

/**
 * Build a fully-qualified canonical URL from a path.
 * - Root "/" stays as "/".
 * - Other paths are stripped of trailing slashes for canonical consistency.
 */
export function buildCanonical(path: string): string {
	if (!path || path === "/") return `${SITE_URL}/`;
	const cleaned = path.startsWith("/") ? path : `/${path}`;
	const noTrailing = cleaned.length > 1 ? cleaned.replace(/\/+$/, "") : cleaned;
	return `${SITE_URL}${noTrailing}`;
}

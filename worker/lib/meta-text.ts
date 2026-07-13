/**
 * Clamp SEO title/description to search-snippet-friendly lengths.
 * Word-boundary truncate with ellipsis when over max.
 */
export function clampMetaText(text: string, max: number): string {
	const normalized = text.replace(/\s+/g, " ").trim();
	if (normalized.length <= max) return normalized;
	if (max < 2) return "…";
	const sliced = normalized.slice(0, max - 1);
	const lastSpace = sliced.lastIndexOf(" ");
	const base =
		lastSpace > Math.floor(max * 0.6) ? sliced.slice(0, lastSpace) : sliced;
	return `${base}…`;
}

/** Google typically displays ~50–60 chars of title. */
export const META_TITLE_MAX = 60;
/** Google typically displays ~150–160 chars of description. */
export const META_DESC_MAX = 160;

/**
 * Build `{pageTitle}{suffix}` while keeping the full string within META_TITLE_MAX.
 * Truncates the page portion first so the site suffix stays intact when possible.
 */
export function buildPageTitle(pageTitle: string, suffix: string): string {
	const full = `${pageTitle}${suffix}`;
	if (full.length <= META_TITLE_MAX) return full;
	const maxBase = Math.max(8, META_TITLE_MAX - suffix.length);
	return `${clampMetaText(pageTitle, maxBase)}${suffix}`;
}

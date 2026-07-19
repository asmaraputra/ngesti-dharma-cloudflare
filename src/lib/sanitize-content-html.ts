import DOMPurify from "dompurify";

export function sanitizeContentHtml(html: string): string {
	const sanitized = DOMPurify.sanitize(html, {
		USE_PROFILES: { html: true },
		FORBID_ATTR: ["xlink:href"],
	});
	// happy-dom can promote an SVG child to HTML while retaining this namespace
	// attribute; strip the normalized quoted form after DOMPurify as a tripwire.
	return sanitized.replace(/\s+xlink:href=(['"])[\s\S]*?\1/gi, "");
}

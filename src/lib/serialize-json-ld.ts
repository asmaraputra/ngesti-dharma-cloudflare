/** Escape `<` so user-controlled JSON-LD cannot break out of the script tag. */
export function serializeJsonLd(block: object): string {
	return JSON.stringify(block).replace(/</g, "\\u003c");
}
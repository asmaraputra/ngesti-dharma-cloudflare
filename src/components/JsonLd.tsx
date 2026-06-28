import { useHead } from "@unhead/react";
import { serializeJsonLd } from "@/lib/serialize-json-ld";

interface JsonLdProps {
	data: object | object[];
}

/**
 * Inject one or more JSON-LD structured data blocks into <head>.
 *
 * Renders nothing visually; uses @unhead/react to manage the
 * <script type="application/ld+json"> elements.
 *
 * Usage:
 *   <JsonLd data={articleSchema(article)} />
 *   <JsonLd data={[articleSchema(article), breadcrumbSchema(items)]} />
 */
export function JsonLd({ data }: JsonLdProps) {
	const blocks = Array.isArray(data) ? data : [data];

	useHead({
		script: blocks.map((block) => ({
			type: "application/ld+json",
			innerHTML: serializeJsonLd(block),
		})),
	});

	return null;
}

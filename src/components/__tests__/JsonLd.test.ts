import { describe, it, expect } from "vitest";
import { serializeJsonLd } from "@/lib/serialize-json-ld";

describe("serializeJsonLd", () => {
	it("escapes < so injected title cannot break out of script tag", () => {
		const result = serializeJsonLd({
			"@type": "Article",
			headline: '</script><img onerror=alert(1) src=x>',
		});
		expect(result).not.toContain("</script>");
		expect(result).toContain("\\u003c/script>");
	});
});
import { describe, expect, it } from "vitest";
import { transformContentImages } from "../transform-content-images";
import { sanitizeContentHtml } from "../sanitize-content-html";

describe("article HTML render pipeline", () => {
	it("removes executable markup after image transformation", () => {
		const attacks = [
			'<script>globalThis.pwned=true</script><p>Aman</p>',
			'<img src="/uploads/x.webp" onerror="globalThis.pwned=true">',
			'<a href="javascript:globalThis.pwned=true">klik</a>',
			'<svg><a xlink:href="javascript:globalThis.pwned=true">x</a></svg>',
		];

		for (const attack of attacks) {
			const root = document.createElement("div");
			root.innerHTML = sanitizeContentHtml(transformContentImages(attack));

			expect(root.querySelector("script")).toBeNull();
			expect(root.querySelector("[onerror], [onclick], [onload]")).toBeNull();
			expect(root.innerHTML.toLowerCase()).not.toContain("javascript:");
		}
	});
});

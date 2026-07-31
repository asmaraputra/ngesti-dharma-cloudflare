// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
	refToR2Key,
	usageForKey,
	type R2UsageIndex,
} from "../r2-usage";

describe("refToR2Key", () => {
	it("maps worker and relative paths", () => {
		// Both worker image prefixes must normalize: /api/v1/images/ is what the
		// upload route returns now, /api/images/ is still stored on older rows.
		// Missing either one mis-flags a live object as orphan in /admin/storage.
		expect(refToR2Key("/api/v1/images/uploads/a.webp")).toBe("uploads/a.webp");
		expect(refToR2Key("/api/images/uploads/a.webp")).toBe("uploads/a.webp");
		expect(refToR2Key("uploads/a.webp")).toBe("uploads/a.webp");
		expect(refToR2Key("/body/hero-bgn/x.avif")).toBe("body/hero-bgn/x.avif");
		expect(refToR2Key("/articles/thumb.jpg")).toBe("articles/thumb.jpg");
		expect(refToR2Key("/api/v1/books/files/books/covers/c.png")).toBe(
			"books/covers/c.png",
		);
	});

	it("ignores external URLs", () => {
		expect(
			refToR2Key("https://images.unsplash.com/photo-123?w=800"),
		).toBeNull();
	});
});

describe("usageForKey", () => {
	const index: R2UsageIndex = {
		keys: new Set(["books/covers/live.png"]),
		prefixes: ["books/pages/doahindu/v1/", "body/hero-bgn/"],
	};

	it("marks exact and prefix matches as used", () => {
		expect(usageForKey("books/covers/live.png", index)).toBe("used");
		expect(usageForKey("books/pages/doahindu/v1/page-1.webp", index)).toBe(
			"used",
		);
		expect(usageForKey("body/hero-bgn/slide.avif", index)).toBe("used");
	});

	it("marks the rest orphan", () => {
		expect(usageForKey("books/covers/old.png", index)).toBe("orphan");
		expect(usageForKey("books/pages/doahindu/v0/page-1.webp", index)).toBe(
			"orphan",
		);
	});
});

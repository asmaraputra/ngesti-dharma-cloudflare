import { describe, it, expect } from "vitest";
import {
	sanitizeString,
	isValidUrl,
	isValidSlug,
	isValidImageExtension,
} from "../core-utils";

describe("sanitizeString", () => {
	it("should remove HTML tags but keep content", () => {
		expect(sanitizeString('<script>alert("xss")</script>')).toBe(
			'alert("xss")',
		);
		expect(sanitizeString("<b>Hello</b> World")).toBe("Hello World");
	});

	it("should keep special characters as plain text", () => {
		expect(sanitizeString("Test & string")).toBe("Test & string");
		expect(sanitizeString('"quotes"')).toBe('"quotes"');
		expect(sanitizeString("'single'")).toBe("'single'");
	});

	it("should remove empty tags", () => {
		expect(sanitizeString("<script>")).toBe("");
		expect(sanitizeString("<img>")).toBe("");
		expect(sanitizeString("<div></div>")).toBe("");
	});

	it("should handle empty strings", () => {
		expect(sanitizeString("")).toBe("");
	});

	it("should handle non-string input", () => {
		expect(sanitizeString(null as any)).toBe("");
		expect(sanitizeString(undefined as any)).toBe("");
		expect(sanitizeString(123 as any)).toBe("");
	});
});

describe("isValidUrl", () => {
	it("should accept valid HTTPS URLs from trusted domains", () => {
		expect(isValidUrl("https://images.unsplash.com/photo-123")).toBe(true);
		expect(isValidUrl("https://utfs.io/f/abc123")).toBe(true);
		expect(isValidUrl("https://ufs.sh/f/abc123")).toBe(true);
	});

	it("should reject non-HTTPS URLs (except localhost)", () => {
		expect(isValidUrl("http://evil.com/image.jpg")).toBe(false);
		expect(isValidUrl("ftp://images.unsplash.com/photo")).toBe(false);
	});

	it("should accept localhost only when running on localhost (dev)", () => {
		// No host → production behaviour, localhost rejected
		expect(isValidUrl("http://localhost:3000/image.jpg")).toBe(false);
		expect(isValidUrl("http://127.0.0.1:3000/image.jpg")).toBe(false);

		// Host header indicates dev → localhost accepted
		expect(
			isValidUrl("http://localhost:3000/image.jpg", "localhost:3002"),
		).toBe(true);
		expect(
			isValidUrl("http://127.0.0.1:3000/image.jpg", "127.0.0.1:3002"),
		).toBe(true);
	});

	it('should reject hostile lookalike hosts that contain "localhost"', () => {
		// Substring matching would have wrongly accepted these; exact-match guards it.
		expect(
			isValidUrl("http://localhost:3000/image.jpg", "evil-localhost.com"),
		).toBe(false);
		expect(
			isValidUrl(
				"http://127.0.0.1:3000/image.jpg",
				"attacker.com.localhost.evil",
			),
		).toBe(false);
	});

	it("should reject untrusted domains", () => {
		expect(isValidUrl("https://evil.com/image.jpg")).toBe(false);
		expect(isValidUrl("https://malicious.site/photo.png")).toBe(false);
	});

	it("should reject malformed URLs", () => {
		expect(isValidUrl("not-a-url")).toBe(false);
		expect(isValidUrl("")).toBe(false);
		expect(isValidUrl("javascript:alert(1)")).toBe(false);
	});
});

describe("isValidSlug", () => {
	it("should accept valid slugs", () => {
		expect(isValidSlug("my-blog-post")).toBe(true);
		expect(isValidSlug("article-123")).toBe(true);
		expect(isValidSlug("hello-world-2024")).toBe(true);
	});

	it("should reject invalid slugs", () => {
		expect(isValidSlug("My Blog Post")).toBe(false); // spaces
		expect(isValidSlug("blog_post")).toBe(false); // underscore
		expect(isValidSlug("UPPERCASE")).toBe(false); // uppercase
		expect(isValidSlug("post@2024")).toBe(false); // special chars
		expect(isValidSlug("")).toBe(false); // empty
	});
});

describe("isValidImageExtension", () => {
	it("should accept valid image extensions", () => {
		expect(isValidImageExtension("https://example.com/image.jpg")).toBe(true);
		expect(isValidImageExtension("https://example.com/photo.jpeg")).toBe(true);
		expect(isValidImageExtension("https://example.com/pic.png")).toBe(true);
		expect(isValidImageExtension("https://example.com/img.gif")).toBe(true);
		expect(isValidImageExtension("https://example.com/photo.webp")).toBe(true);
	});

	it("should be case insensitive", () => {
		expect(isValidImageExtension("https://example.com/IMAGE.JPG")).toBe(true);
		expect(isValidImageExtension("https://example.com/PHOTO.PNG")).toBe(true);
	});

	it("should reject non-image extensions", () => {
		expect(isValidImageExtension("https://example.com/file.pdf")).toBe(false);
		expect(isValidImageExtension("https://example.com/script.js")).toBe(false);
		expect(isValidImageExtension("https://example.com/doc.txt")).toBe(false);
	});
});

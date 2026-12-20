import { describe, it, expect } from "vitest";
import {
	sanitizeString,
	sanitizeHtml,
	isValidUrl,
	isValidSlug,
	isValidImageExtension,
	detectMimeFromBytes,
	verifyImageMagicBytes,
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

describe("sanitizeHtml", () => {
	it("removes script/style/iframe blocks", () => {
		expect(sanitizeHtml('<p>ok</p><script>alert(1)</script>')).toBe("<p>ok</p>");
		expect(sanitizeHtml('<style>body{x:1}</style><p>ok</p>')).toBe("<p>ok</p>");
		expect(sanitizeHtml('<iframe src="//evil"></iframe><p>ok</p>')).toBe("<p>ok</p>");
	});

	it("strips quoted inline event handlers", () => {
		expect(sanitizeHtml('<img src="x" onerror="alert(1)">')).not.toMatch(/onerror/i);
		expect(sanitizeHtml("<a href='#' onclick='x()'>y</a>")).not.toMatch(/onclick/i);
	});

	it("strips UNQUOTED inline event handlers (previous bypass)", () => {
		const out = sanitizeHtml("<img src=x onerror=alert(1)>");
		expect(out).not.toMatch(/onerror/i);
	});

	it("collapses nested javascript: URLs to a fixed point (previous bypass)", () => {
		const out = sanitizeHtml('<a href="javajavascript:alert(1)">x</a>');
		expect(out.toLowerCase()).not.toContain("javascript:");
	});

	it("removes whitespace-obfuscated javascript: schemes", () => {
		// Tab/newline inside the scheme is ignored by browsers → still executable.
		const out = sanitizeHtml('<a href="java\tscript:alert(1)">x</a>');
		expect(out.toLowerCase()).not.toContain("script:");
		const out2 = sanitizeHtml('<a href="j a v a s c r i p t:alert(1)">x</a>');
		expect(out2.toLowerCase()).not.toContain("script:");
	});

	it("keeps benign markup intact", () => {
		const html = '<h2>Judul</h2><p>Isi <strong>tebal</strong> <a href="https://ok.com">tautan</a></p>';
		expect(sanitizeHtml(html)).toBe(html);
	});

	it("handles non-string input", () => {
		expect(sanitizeHtml(null as any)).toBe("");
		expect(sanitizeHtml(undefined as any)).toBe("");
	});
});

describe("isValidUrl", () => {
	it("should accept both worker image-proxy prefixes", () => {
		// /api/v1/images/ is what the upload route returns now. /api/images/ is
		// what it returned before the prefix fix and is still stored on existing
		// article rows — rejecting it would break editing those articles.
		expect(isValidUrl("/api/v1/images/articles/a.png")).toBe(true);
		expect(isValidUrl("/api/images/articles/a.png")).toBe(true);
		expect(
			isValidUrl("https://ngestidharma.web.id/api/v1/images/articles/a.png"),
		).toBe(true);
	});

	it("should accept valid HTTPS URLs from trusted domains", () => {
		expect(isValidUrl("https://images.unsplash.com/photo-123")).toBe(true);
		expect(isValidUrl("https://utfs.io/f/abc123")).toBe(true);
		expect(isValidUrl("https://ufs.sh/f/abc123")).toBe(true);
		expect(
			isValidUrl("https://img.ngesti-dharma.com/uploads/photo.webp"),
		).toBe(true);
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

describe("detectMimeFromBytes", () => {
	const make = (bytes: number[]): Uint8Array => {
		const arr = new Uint8Array(16);
		bytes.forEach((b, i) => {
			arr[i] = b;
		});
		return arr;
	};

	it("detects PDF", () => {
		expect(detectMimeFromBytes(make([0x25, 0x50, 0x44, 0x46, 0x2d]))).toBe(
			"application/pdf",
		);
	});

	it("detects JPEG", () => {
		expect(
			detectMimeFromBytes(
				make([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]),
			),
		).toBe("image/jpeg");
	});

	it("detects PNG", () => {
		expect(
			detectMimeFromBytes(
				make([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]),
			),
		).toBe("image/png");
	});

	it("detects WebP (RIFF…WEBP)", () => {
		expect(
			detectMimeFromBytes(
				make([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]),
			),
		).toBe("image/webp");
	});

	it("detects GIF89a", () => {
		expect(
			detectMimeFromBytes(
				make([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0]),
			),
		).toBe("image/gif");
	});

	it("detects AVIF (ftyp/avif brand)", () => {
		expect(
			detectMimeFromBytes(
				make([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66]),
			),
		).toBe("image/avif");
	});

	it("rejects HEIC (ftyp/heic) — HEIF family is not accepted", () => {
		expect(
			detectMimeFromBytes(
				make([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63]),
			),
		).toBeNull();
	});

	it("rejects unknown bytes", () => {
		expect(
			detectMimeFromBytes(
				make([0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09]),
			),
		).toBeNull();
		// PE/MZ executable header (truncated under the 5-byte minimum)
		expect(detectMimeFromBytes(make([0x4d, 0x5a]))).toBeNull();
	});
});

describe("verifyImageMagicBytes", () => {
	const makeFile = (bytes: number[], type: string): File => {
		return new File([new Uint8Array(bytes)], "upload.bin", { type });
	};

	it("accepts a valid PNG with matching Content-Type", async () => {
		const file = makeFile(
			[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0],
			"image/png",
		);
		const result = await verifyImageMagicBytes(file, [
			"image/png",
			"image/jpeg",
		]);
		expect("buffer" in result).toBe(true);
	});

	it("rejects a JPEG payload claiming to be PNG (Content-Type spoofing)", async () => {
		const file = makeFile(
			[0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0],
			"image/png",
		);
		const result = await verifyImageMagicBytes(file, [
			"image/png",
			"image/jpeg",
		]);
		expect("error" in result).toBe(true);
		if ("error" in result) {
			expect(result.error).toContain("mismatch");
		}
	});

	it("rejects a non-image payload (e.g. ZIP) claiming image/jpeg", async () => {
		const file = makeFile(
			[0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0, 0, 0, 0, 0], // ZIP signature
			"image/jpeg",
		);
		const result = await verifyImageMagicBytes(file, [
			"image/jpeg",
			"image/png",
		]);
		expect("error" in result).toBe(true);
	});

	it("rejects a detected type not in allowedTypes (PDF when only images allowed)", async () => {
		const file = makeFile(
			[0x25, 0x50, 0x44, 0x46, 0x2d, 0, 0, 0, 0, 0, 0, 0],
			"application/pdf",
		);
		const result = await verifyImageMagicBytes(file, [
			"image/jpeg",
			"image/png",
		]);
		expect("error" in result).toBe(true);
		if ("error" in result) {
			expect(result.error).toContain("not allowed");
		}
	});

	it("accepts a PDF when included in allowedTypes", async () => {
		const file = makeFile(
			[0x25, 0x50, 0x44, 0x46, 0x2d, 0, 0, 0, 0, 0, 0, 0],
			"application/pdf",
		);
		const result = await verifyImageMagicBytes(file, ["application/pdf"]);
		expect("buffer" in result).toBe(true);
	});
});

import type { Hono } from "hono";
import type { Env } from "../core-utils";
import {
	bad,
	internalError,
	isValidSlug,
	notFound,
} from "../core-utils";
import { isAuthenticated } from "../middleware/auth";
import { type BookContext, type BookRecord } from "../book-utils";
import { isBookVisibleToPublic } from "@shared/visibility";
import {
	BOOK_PDF_ENVELOPE,
	BOOK_PDF_ENVELOPE_LENGTH,
	BOOK_PDF_READER_HEADER,
	BOOK_PDF_READER_HEADER_VALUE,
} from "@shared/book-pdf";
import { bookStore } from "../stores/books";

function getReturnedRange(
	object: { range?: R2Range },
	totalSize: number,
) {
	const range = object.range;
	if (!range || "suffix" in range) return null;
	const { offset, length } = range;
	if (typeof offset !== "number" || typeof length !== "number") return null;
	if (offset === 0 && length >= totalSize) return null;

	return {
		start: offset,
		end: offset + length - 1,
		length,
	};
}
function buildBookPdfHeaders(
	book: BookRecord,
	contentLength: number,
): Headers {
	const headers = new Headers();
	headers.set("Content-Type", "application/octet-stream");
	headers.set("Content-Disposition", "inline");
	headers.set(
		"Cache-Control",
		book.status === "published" ? "public, max-age=3600" : "private, no-store",
	);
	headers.set("X-Content-Type-Options", "nosniff");
	headers.set("Accept-Ranges", "bytes");
	const updatedAt = book.updated_at ?? book.created_at;
	if (updatedAt) {
		const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(updatedAt)
			? `${updatedAt.replace(" ", "T")}Z`
			: updatedAt;
		const date = new Date(normalized);
		if (!Number.isNaN(date.getTime())) {
			headers.set("Last-Modified", date.toUTCString());
		}
	}
	headers.set("Content-Length", String(contentLength));
	return headers;
}

function wrapPdfWithEnvelope(pdfBytes: ArrayBuffer): Uint8Array {
	const wrapped = new Uint8Array(BOOK_PDF_ENVELOPE_LENGTH + pdfBytes.byteLength);
	wrapped.set(BOOK_PDF_ENVELOPE, 0);
	wrapped.set(new Uint8Array(pdfBytes), BOOK_PDF_ENVELOPE_LENGTH);
	return wrapped;
}

// Stream the 8-byte envelope followed by the R2 body, without buffering the
// whole PDF into Worker memory (128MB limit). Used for full-body responses;
// Range requests bypass the envelope so offsets stay correct.
function streamPdfWithEnvelope(
	body: ReadableStream<Uint8Array>,
): ReadableStream<Uint8Array> {
	const reader = body.getReader();
	return new ReadableStream<Uint8Array>({
		start(controller) {
			controller.enqueue(BOOK_PDF_ENVELOPE);
		},
		async pull(controller) {
			const { done, value } = await reader.read();
			if (done) {
				controller.close();
				return;
			}
			if (value) controller.enqueue(value);
		},
		cancel(reason) {
			void reader.cancel(reason);
		},
	});
}

async function readR2ObjectBytes(object: {
	body: ReadableStream<Uint8Array> | null;
	arrayBuffer?: () => Promise<ArrayBuffer>;
}): Promise<ArrayBuffer> {
	if (typeof object.arrayBuffer === "function") {
		return object.arrayBuffer();
	}
	if (!object.body) {
		throw new Error("Empty R2 object body");
	}

	const reader = object.body.getReader();
	const chunks: Uint8Array[] = [];
	let total = 0;

	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		if (value) {
			chunks.push(value);
			total += value.byteLength;
		}
	}

	const combined = new Uint8Array(total);
	let offset = 0;
	for (const chunk of chunks) {
		combined.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return combined.buffer;
}

async function resolveBookPdfAccess(c: BookContext, slug: string) {
	// The reader-header gate lives here so every PDF delivery path shares one
	// check. It used to sit in the POST handler only, which left GET/HEAD open:
	// `Range: bytes=0-` returned the raw PDF with no envelope, defeating the
	// envelope, the /pdf redirect, and the POST gate at once.
	if (c.req.header(BOOK_PDF_READER_HEADER) !== BOOK_PDF_READER_HEADER_VALUE) {
		return {
			error: c.json({ success: false, error: "Forbidden" }, 403) as Response,
		};
	}

	if (!isValidSlug(slug)) {
		return { error: bad(c, "Invalid slug format") as Response };
	}

	const book = await bookStore(c.env).findBySlug(slug);
	if (!book) {
		return { error: notFound(c, "Book not found") as Response };
	}

	const authenticated = await isAuthenticated(c);
	if (!authenticated && !isBookVisibleToPublic(book)) {
		return { error: notFound(c, "Book not found") as Response };
	}

	return { book };
}

export function registerBookReaderRoutes(
	app: Hono<{ Bindings: Env }>,
) {
	app.get("/books/:slug/cover", async (c) => {
		const slug = c.req.param("slug");
		if (!isValidSlug(slug)) {
			return bad(c, "Invalid slug format");
		}

		try {
			const book = await bookStore(c.env).findBySlug(slug);
			if (!book) {
				return notFound(c, "Book not found");
			}

			const authenticated = await isAuthenticated(c);
			if (!authenticated && !isBookVisibleToPublic(book)) {
				return notFound(c, "Book not found");
			}

			const object = await c.env.R2_IMAGES.get(book.coverKey);
			if (!object) {
				return notFound(c, "Cover not found");
			}

			const headers = new Headers();
			headers.set(
				"Content-Type",
				object.httpMetadata?.contentType || "image/webp",
			);
			headers.set(
				"Cache-Control",
				book.status === "published"
					? "public, max-age=31536000, immutable"
					: "private, no-store",
			);
			headers.set("X-Content-Type-Options", "nosniff");
			return new Response(object.body, { headers });
		} catch (error) {
			return internalError(c, "Failed to serve book cover", error);
		}
	});

	// Legacy '/pdf' URLs redirect to the SPA reader so download managers (IDM, etc.)
	// never receive a direct PDF response from a bookmarked link.
	app.get("/books/:slug/pdf", async (c) => {
		const slug = c.req.param("slug");
		if (!isValidSlug(slug)) {
			return bad(c, "Invalid slug format");
		}
		return c.redirect(`/buku/${slug}`, 302);
	});

	// POST is the primary delivery path — IDM rarely intercepts POST responses.
	app.post("/books/:slug/read", async (c) => {
		const slug = c.req.param("slug");

		try {
			const access = await resolveBookPdfAccess(c, slug);
			if ("error" in access && access.error) return access.error;
			const { book } = access;

			const object = await c.env.R2_IMAGES.get(book.pdfKey);
			if (!object) {
				return notFound(c, "PDF not found");
			}

			if (!object.body) {
				const body = wrapPdfWithEnvelope(await readR2ObjectBytes(object));
				const headers = buildBookPdfHeaders(book, body.byteLength);
				return new Response(body, { headers });
			}

			const headers = buildBookPdfHeaders(
				book,
				object.size + BOOK_PDF_ENVELOPE_LENGTH,
			);
			return new Response(streamPdfWithEnvelope(object.body), { headers });
		} catch (error) {
			return internalError(c, "Failed to serve book PDF", error);
		}
	});

	// GET/HEAD kept for size probes (HEAD) and byte-range consumers. Full GET bodies
	// include the anti-IDM envelope; Range requests skip it to preserve offsets.
	app.on(["GET", "HEAD"], ["/books/:slug/read"], async (c) => {
		const slug = c.req.param("slug");

		try {
			const access = await resolveBookPdfAccess(c, slug);
			if ("error" in access && access.error) return access.error;
			const { book } = access;

			const hasRange = c.req.raw.headers.has("range");
			if (c.req.method === "HEAD" && !hasRange) {
				const metadata = await c.env.R2_IMAGES.head(book.pdfKey);
				if (!metadata) return notFound(c, "PDF not found");
				return new Response(null, {
					headers: buildBookPdfHeaders(book, metadata.size),
				});
			}
			// R2 throws when the range starts past the object end. Uncaught it became
			// a 500 plus one error_logs row, so a public endpoint could flood the
			// admin error table in a loop.
			let object: Awaited<ReturnType<typeof c.env.R2_IMAGES.get>>;
			try {
				object = await c.env.R2_IMAGES.get(
					book.pdfKey,
					hasRange ? { range: c.req.raw.headers } : undefined,
				);
			} catch (rangeError) {
				if (!hasRange) throw rangeError;
				return c.json(
					{ success: false, error: "Requested range not satisfiable" },
					416,
				);
			}
			if (!object) {
				return notFound(c, "PDF not found");
			}

			const returnedRange = getReturnedRange(object, object.size);
			const isRangedBody = Boolean(hasRange || returnedRange);
			const headers = buildBookPdfHeaders(
				book,
				c.req.method === "HEAD" || isRangedBody
					? (returnedRange?.length ?? object.size)
					: object.size + BOOK_PDF_ENVELOPE_LENGTH,
			);

			if (returnedRange) {
				headers.set(
					"Content-Range",
					`bytes ${returnedRange.start}-${returnedRange.end}/${object.size}`,
				);
				headers.set("Content-Length", String(returnedRange.length));
			}

			if (c.req.method === "HEAD") {
				return new Response(null, { headers });
			}

			if (isRangedBody) {
				return new Response(object.body, {
					headers,
					status: returnedRange ? 206 : 200,
				});
			}

			const body = object.body
				? streamPdfWithEnvelope(object.body)
				: wrapPdfWithEnvelope(await readR2ObjectBytes(object));
			return new Response(body, { headers });
		} catch (error) {
			return internalError(c, "Failed to serve book PDF", error);
		}
	});
}

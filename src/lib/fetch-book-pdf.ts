import {
	BOOK_PDF_FETCH_HEADERS,
	stripBookPdfEnvelope,
} from "@shared/book-pdf";

export interface FetchBookPdfOptions {
	signal?: AbortSignal;
	onProgress?: (loaded: number, total: number) => void;
}

export async function fetchBookPdfBytes(
	pdfUrl: string,
	options?: FetchBookPdfOptions,
): Promise<Uint8Array> {
	const response = await fetch(pdfUrl, {
		method: "POST",
		headers: BOOK_PDF_FETCH_HEADERS,
		credentials: "same-origin",
		cache: "no-store",
		signal: options?.signal,
	});
	if (!response.ok) {
		throw new Error(`HTTP ${response.status}`);
	}

	const expectedLength = Number(response.headers.get("Content-Length"));
	const hasKnownLength =
		Number.isSafeInteger(expectedLength) && expectedLength > 0;
	const total = hasKnownLength ? expectedLength : 0;
	const reader = response.body?.getReader();
	if (!reader) {
		throw new Error("Empty response body");
	}

	const combined = hasKnownLength ? new Uint8Array(expectedLength) : null;
	const chunks: Uint8Array[] = [];
	let loaded = 0;

	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		if (value) {
			if (combined) {
				if (loaded + value.byteLength > combined.byteLength) {
					throw new Error("PDF response exceeded Content-Length");
				}
				combined.set(value, loaded);
			} else {
				chunks.push(value);
			}
			loaded += value.byteLength;
			options?.onProgress?.(loaded, total);
		}
	}

	if (combined) {
		if (loaded < combined.byteLength) {
			throw new Error("PDF response shorter than Content-Length");
		}
		return stripBookPdfEnvelope(combined);
	}

	const fallback = new Uint8Array(loaded);
	let offset = 0;
	for (const chunk of chunks) {
		fallback.set(chunk, offset);
		offset += chunk.byteLength;
	}

	return stripBookPdfEnvelope(fallback);
}

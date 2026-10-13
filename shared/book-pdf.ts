/** 8-byte prefix prepended to PDF bodies so download managers cannot sniff %PDF-. */
export const BOOK_PDF_ENVELOPE = new Uint8Array([
	0x4e, 0x44, 0x48, 0x41, 0x52, 0x4d, 0x41, 0x00,
]);

export const BOOK_PDF_ENVELOPE_LENGTH = BOOK_PDF_ENVELOPE.byteLength;

export const BOOK_PDF_READER_HEADER = "X-Dharma-Reader";
export const BOOK_PDF_READER_HEADER_VALUE = "1";

export const BOOK_PDF_FETCH_HEADERS: Record<string, string> = {
	[BOOK_PDF_READER_HEADER]: BOOK_PDF_READER_HEADER_VALUE,
	"X-Requested-With": "XMLHttpRequest",
	Accept: "application/octet-stream",
};

function envelopeMatches(bytes: Uint8Array): boolean {
	if (bytes.length < BOOK_PDF_ENVELOPE_LENGTH) return false;
	for (let i = 0; i < BOOK_PDF_ENVELOPE_LENGTH; i++) {
		if (bytes[i] !== BOOK_PDF_ENVELOPE[i]) return false;
	}
	return true;
}

export function stripBookPdfEnvelope<TBuffer extends ArrayBufferLike = ArrayBuffer>(
	buffer: ArrayBuffer | Uint8Array<TBuffer>,
): Uint8Array<TBuffer | ArrayBuffer> {
	const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
	if (!envelopeMatches(bytes)) {
		throw new Error("Invalid book payload: missing envelope");
	}
	const pdf = bytes.subarray(BOOK_PDF_ENVELOPE_LENGTH);
	if (pdf.byteLength === 0) {
		throw new Error("Empty book payload after envelope");
	}
	const magic = String.fromCharCode(...pdf.subarray(0, 5));
	if (!magic.startsWith("%PDF-")) {
		throw new Error(`Invalid PDF magic bytes (expected %PDF-, got ${magic})`);
	}
	return pdf;
}
import type { BookStatus, DigitalBook } from '@shared/types';

export type BookReaderMode = 'page-images' | 'pdf';

interface ReaderModeInput {
  book?: DigitalBook | null;
  online: boolean;
  hasOfflinePdfData: boolean;
}

export function getBookReaderMode({
  book,
  online,
  hasOfflinePdfData,
}: ReaderModeInput): BookReaderMode {
  if (hasOfflinePdfData || !online) return 'pdf';
  if (book?.pageImagesReady && book.pageImagesUrl) return 'page-images';
  return 'pdf';
}

interface PublishValidationInput {
  status: BookStatus;
  pdfKey: string;
  pageImageReady: boolean;
  allowPdfFallback: boolean;
}

export function validateBookImagePublishState({
  status,
  pdfKey,
  pageImageReady,
  allowPdfFallback,
}: PublishValidationInput): string | null {
  if (status !== 'published' || !pdfKey || pageImageReady || allowPdfFallback) {
    return null;
  }

  return 'Konversi halaman WebP belum selesai. Selesaikan konversi atau aktifkan fallback PDF.js.';
}

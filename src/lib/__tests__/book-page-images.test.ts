import { describe, expect, it } from 'vitest';
import { getBookReaderMode, validateBookImagePublishState } from '../book-page-images';
import type { DigitalBook } from '@shared/types';

const baseBook: DigitalBook = {
  id: 'book',
  slug: 'book',
  title: 'Book',
  coverUrl: '/api/v1/books/book/cover',
  pdfUrl: '/api/v1/books/book/pdf',
  status: 'published',
};

describe('book page image helpers', () => {
  it('uses page images when the book has a ready manifest and the browser is online', () => {
    expect(getBookReaderMode({
      book: {
        ...baseBook,
        pageImagesReady: true,
        pageImagesUrl: '/api/v1/books/book/pages',
      },
      online: true,
      hasOfflinePdfData: false,
    })).toBe('page-images');
  });

  it('falls back to PDF when offline cached PDF data is active', () => {
    expect(getBookReaderMode({
      book: {
        ...baseBook,
        pageImagesReady: true,
        pageImagesUrl: '/api/v1/books/book/pages',
      },
      online: false,
      hasOfflinePdfData: true,
    })).toBe('pdf');
  });

  it('falls back to PDF when page images are not ready', () => {
    expect(getBookReaderMode({
      book: baseBook,
      online: true,
      hasOfflinePdfData: false,
    })).toBe('pdf');
  });

  it('blocks published books without generated page images by default', () => {
    expect(validateBookImagePublishState({
      status: 'published',
      pdfKey: 'books/pdf/book.pdf',
      pageImageReady: false,
      allowPdfFallback: false,
    })).toBe('Konversi halaman WebP belum selesai. Selesaikan konversi atau aktifkan fallback PDF.js.');
  });

  it('allows published books without page images when fallback is explicitly enabled', () => {
    expect(validateBookImagePublishState({
      status: 'published',
      pdfKey: 'books/pdf/book.pdf',
      pageImageReady: false,
      allowPdfFallback: true,
    })).toBeNull();
  });
});

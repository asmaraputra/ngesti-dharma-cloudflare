import { describe, expect, it } from 'vitest';
import { buildBookAssetUrl, isBookVisibleToPublic, isValidBookStatus, toPublicBook } from '../book-utils';
import type { BookRecord } from '../book-utils';

const baseBook: BookRecord = {
  id: 'sample-book',
  slug: 'sample-book',
  title: 'Sample Book',
  coverKey: 'books/covers/sample.webp',
  pdfKey: 'books/pdf/sample.pdf',
  status: 'published',
  pageCount: 12,
  created_at: '2026-04-25 10:00:00',
  updated_at: '2026-04-25 10:00:00',
};

describe('book-utils', () => {
  it('accepts only supported book statuses', () => {
    expect(isValidBookStatus('published')).toBe(true);
    expect(isValidBookStatus('private')).toBe(true);
    expect(isValidBookStatus('draft')).toBe(false);
    expect(isValidBookStatus('')).toBe(false);
  });

  it('keeps private books hidden from public requests', () => {
    expect(isBookVisibleToPublic(baseBook)).toBe(true);
    expect(isBookVisibleToPublic({ ...baseBook, status: 'private' })).toBe(false);
  });

  it('builds public asset URLs from the book slug and asset kind', () => {
    expect(buildBookAssetUrl(baseBook, 'cover')).toBe('/api/v1/books/sample-book/cover');
    expect(buildBookAssetUrl(baseBook, 'pdf')).toBe('/api/v1/books/sample-book/pdf');
  });

  it('exposes page image manifest URL only when generated images are ready', () => {
    expect(toPublicBook(baseBook).pageImagesUrl).toBeUndefined();
    expect(toPublicBook({
      ...baseBook,
      pageImageReady: 1,
      pageImageManifestKey: 'books/pages/sample-book/v1/manifest.json',
      pageImageVersion: 1,
    }).pageImagesUrl).toBe('/api/v1/books/sample-book/pages');
  });
});

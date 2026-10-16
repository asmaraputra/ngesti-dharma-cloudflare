import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { api } from '@/lib/api-client';
import { AdminBooksPage } from '../AdminBooksPage';
import { AdminAnalyticsPage } from '../AdminAnalyticsPage';
import { AdminErrorsPage } from '../AdminErrorsPage';
import { AdminStoragePage } from '../AdminStoragePage';

vi.mock('@/lib/api-client', () => ({ api: vi.fn() }));

function renderPage(page: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter>{page}</MemoryRouter></QueryClientProvider>);
}

describe('Pencil admin workspace', () => {
  beforeEach(() => vi.mocked(api).mockReset());

  it('filters book cards by author and access, and preserves editing without exposing a private reading link', async () => {
    vi.mocked(api).mockResolvedValue({ items: [
      { slug: 'public', title: 'Doa Hindu', author: 'Dharmo', status: 'published', pageCount: 11, coverUrl: '/cover-a', coverKey: 'a', pdfKey: 'a.pdf' },
      { slug: 'private', title: 'Catatan Umat', author: 'Pengelola', status: 'private', pageCount: 10, coverUrl: '/cover-b', coverKey: 'b', pdfKey: 'b.pdf' },
    ] });
    renderPage(<AdminBooksPage />);
    expect(await screen.findByRole('heading', { name: 'Catatan Umat' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Baca publik/i })).toHaveLength(1);
    fireEvent.change(screen.getByRole('combobox', { name: 'Status buku' }), { target: { value: 'private' } });
    expect(screen.queryByRole('heading', { name: 'Doa Hindu' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Baca publik/i })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cari buku' }), { target: { value: 'dharmo' } });
    expect(screen.getByText('Tidak ada buku yang sesuai.')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cari buku' }), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Edit buku Catatan Umat' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('Edit Buku Digital');
    expect(screen.getByLabelText('Judul')).toHaveValue('Catatan Umat');
  });

  it('derives analytics from existing overview data and distinguishes cumulative reach from period activity', async () => {
    vi.mocked(api).mockResolvedValue({
      visitors: { total: 16, today: 0 }, gallery: { total: 9 },
      articles: { total: 7, published: 7, draft: 0, byCategory: [{ name: 'Tanpa kategori', count: 6 }, { name: 'Umum', count: 1 }], recent: [] },
      books: { total: 2, published: 2, private: 0, totalPages: 21, byCategory: [], recent: [] },
      trend: [{ day: '2026-10-01', articles: 1, books: 2, gallery: 3 }],
    });
    renderPage(<AdminAnalyticsPage />);
    expect(await screen.findByText('100%')).toBeInTheDocument();
    expect(screen.getByText('6 dari 7 artikel belum memiliki kategori.')).toBeInTheDocument();
    expect(screen.getByText('1 artikel · 2 buku · 3 foto galeri')).toBeInTheDocument();
    expect(screen.getByText(/Total kumulatif/)).toBeInTheDocument();
  });

  it('does not claim all categories are complete when only top categories were returned', async () => {
    vi.mocked(api).mockResolvedValue({
      visitors: { total: 0, today: 0 }, gallery: { total: 0 },
      articles: { total: 11, published: 11, draft: 0, byCategory: Array.from({ length: 10 }, (_, i) => ({ name: `Kategori ${i}`, count: 1 })), recent: [] },
      books: { total: 0, published: 0, private: 0, totalPages: 0, byCategory: [], recent: [] }, trend: [],
    });
    renderPage(<AdminAnalyticsPage />);
    expect(await screen.findByText('Periksa kategori koleksi.')).toBeInTheDocument();
    expect(screen.queryByText('Kategori sudah tertata.')).not.toBeInTheDocument();
  });

  it('labels book details as a loaded subset when the server has more books', async () => {
    vi.mocked(api).mockResolvedValue({ items: [{ slug: 'one', title: 'Buku satu', status: 'published', pageCount: 5 }], pagination: { total: 51 } });
    renderPage(<AdminBooksPage />);
    expect(await screen.findByText(/1 buku dimuat dari 51/)).toBeInTheDocument();
    expect(screen.getByText('Publik dimuat')).toBeInTheDocument();
    expect(screen.getByText('Halaman dimuat')).toBeInTheDocument();
  });

  it('shows log details even without a stack and requires confirmation to purge old logs', async () => {
    vi.mocked(api).mockImplementation(async (path) => String(path).includes('summary') ? { total: 1, errors: 1, warnings: 0, last24h: 1 } : {
      items: [{ id: 'one', message: 'Contoh kesalahan', source: 'client', timestamp: '2026-10-01T08:00:00Z', severity: 'error', url: '/', stack: null }],
      pagination: { page: 1, limit: 5, total: 1, totalPages: 1 },
    });
    renderPage(<AdminErrorsPage />);
    await screen.findByRole('button', { name: 'Detail log Contoh kesalahan' });
    fireEvent.click(screen.getByRole('button', { name: 'Detail log Contoh kesalahan' }));
    expect(screen.getByText('Stack trace tidak tersedia.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Bersihkan log lama' }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(vi.mocked(api).mock.calls.some(([, options]) => options?.method === 'DELETE')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
  });

  it('filters storage items and blocks deletion or raw opening of referenced book files', async () => {
    vi.mocked(api).mockResolvedValue({ prefix: 'books/pdfs/', prefixes: [], truncated: false, cursor: null, objects: [
      { key: 'books/pdfs/used.pdf', usage: 'used', url: '/api/v1/images/books/pdfs/used.pdf', size: 4096, uploaded: '2026-10-01' },
      { key: 'uploads/free.jpg', usage: 'orphan', url: '/uploads/free.jpg', size: 512, uploaded: '2026-10-01' },
    ] });
    renderPage(<AdminStoragePage />);
    await screen.findByText('books/pdfs/used.pdf');
    expect(screen.getByRole('button', { name: 'Hapus books/pdfs/used.pdf' })).toBeDisabled();
    expect(screen.queryByRole('link', { name: /Buka books\/pdfs\/used.pdf/ })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cari file atau folder' }), { target: { value: 'free' } });
    expect(screen.queryByText('books/pdfs/used.pdf')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('uploads/free.jpg')).toBeInTheDocument());
  });
});

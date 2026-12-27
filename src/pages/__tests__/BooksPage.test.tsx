import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UnheadProvider, createHead } from '@unhead/react/client';
import { BooksPage } from '../BooksPage';
import { queryKeys } from '@/lib/query-keys';

function renderBooksPage(
  queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        retryDelay: 1,
      },
    },
  }),
  initialEntries = ['/buku'],
) {

  const head = createHead();

  return render(
    <UnheadProvider head={head}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={initialEntries}>
          <BooksPage />
        </MemoryRouter>
      </QueryClientProvider>
    </UnheadProvider>,
  );
}

describe('BooksPage', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
    window.localStorage?.clear?.();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function mockPaginatedBooks(failSecondPage = false) {
    const items = Array.from({ length: 51 }, (_, index) => ({
      id: String(index), slug: `buku-${index + 1}`, title: `Buku Dharma ${index + 1}`,
      coverUrl: '/cover.webp', pdfUrl: `/api/v1/books/buku-${index + 1}/read`,
      category: index === 50 ? 'Kategori Terakhir' : 'Dharma',
    }));
    return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const page = Number(new URL(String(input), 'https://example.com').searchParams.get('page') ?? 1);
      return new Response(JSON.stringify(page === 2 && failSecondPage ? { success: false, error: 'Gagal memuat buku' } : {
        success: true, data: { items: items.slice((page - 1) * 50, page * 50), pagination: { page, limit: 50, total: 51, pages: 2 } },
      }), { status: page === 2 && failSecondPage ? 500 : 200, headers: { 'Content-Type': 'application/json' } });
    });
  }

  it('loads all metadata pages and exposes books beyond the first 50 through search and load more', async () => {
    const requests = mockPaginatedBooks();
    renderBooksPage();
    await screen.findByRole('heading', { name: 'Buku Dharma 1' });
    expect(requests).toHaveBeenCalledWith('/api/v1/books?page=2&limit=50', expect.anything());
    expect(screen.queryByRole('heading', { name: 'Buku Dharma 51' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Muat lebih banyak buku' }));
    expect(screen.getByRole('heading', { name: 'Buku Dharma 51' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Muat lebih banyak buku' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cari buku' }), { target: { value: 'Buku Dharma 51' } });
    expect(screen.getByRole('heading', { name: 'Buku Dharma 51' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Buku Dharma 1' })).not.toBeInTheDocument();
    expect(requests).toHaveBeenCalledTimes(2);
  });

  it('finds a book on a later API page without loading more cards first', async () => {
    mockPaginatedBooks();
    renderBooksPage();
    await screen.findByRole('searchbox', { name: 'Cari buku' });
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cari buku' }), { target: { value: 'Buku Dharma 51' } });
    expect(screen.getByRole('heading', { name: 'Buku Dharma 51' })).toBeInTheDocument();
  });

  it('includes categories from later API pages in the category filter', async () => {
    mockPaginatedBooks();
    renderBooksPage();
    const filter = await screen.findByRole('combobox', { name: 'Filter kategori' });
    fireEvent.keyDown(filter, { key: 'Enter' });
    fireEvent.click(await screen.findByRole('option', { name: 'Kategori Terakhir' }));
    expect(screen.getByRole('heading', { name: 'Buku Dharma 51' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Buku Dharma 1' })).not.toBeInTheDocument();
  });

  it('shows a retryable error if a later metadata page fails instead of claiming the catalog is complete', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const requests = mockPaginatedBooks(true);
    renderBooksPage();
    expect(await screen.findByText('Gagal memuat koleksi buku')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Coba Lagi' })).toBeInTheDocument();
    expect(requests).toHaveBeenCalledTimes(2);
    mockPaginatedBooks();
    fireEvent.click(screen.getByRole('button', { name: 'Coba Lagi' }));
    await screen.findByRole('heading', { name: 'Buku Dharma 1' });
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cari buku' }), { target: { value: 'Buku Dharma 51' } });
    expect(screen.getByRole('heading', { name: 'Buku Dharma 51' })).toBeInTheDocument();
  });

  it('exposes refresh failures even when a previous complete collection is cached', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mockPaginatedBooks(true);
    const client = new QueryClient();
    client.setQueryData(queryKeys.books.collection, [{ slug: 'old', title: 'Buku lama', coverUrl: '/cover.webp' }], { updatedAt: 1 });
    renderBooksPage(client);
    expect(await screen.findByText('Gagal memuat koleksi buku')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Coba Lagi' })).toBeInTheDocument();
  });

  it('shows the empty state when the public book list is empty', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            items: [],
            pagination: {
              page: 1,
              limit: 24,
              total: 0,
              pages: 0,
            },
          },
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    );

    renderBooksPage();

    expect(await screen.findByText('Belum ada buku publik')).toBeInTheDocument();
    expect(screen.queryByText('Gagal memuat koleksi buku')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ke Beranda' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('link', { name: 'Kembali ke Blog' })).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not retry failed book list requests on the public page', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          error: 'An internal error occurred',
        }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    );

    renderBooksPage();

    expect(await screen.findByText('Gagal memuat koleksi buku')).toBeInTheDocument();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  });

  it('keeps the save button outside the stretched card link with link before save in DOM order', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            items: [{
              id: '1',
              slug: 'buku-1',
              title: 'Buku Dharma 1',
              coverUrl: '/cover.webp',
              pdfUrl: '/api/v1/books/buku-1/read',
              category: 'Dharma',
            }],
            pagination: { page: 1, limit: 50, total: 1, pages: 1 },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    renderBooksPage();

    const cardLink = await screen.findByRole('link', { name: 'Buku Dharma 1' });
    expect(cardLink).toHaveAttribute('href', '/buku/buku-1');
    const saveBtn = screen.getByRole('button', { name: 'Simpan offline' });
    expect(saveBtn.closest('a')).toBeNull();
    expect(saveBtn).toHaveClass('absolute', 'right-2', 'bottom-2', 'z-10');
    expect(saveBtn.closest('article')).toBe(cardLink.closest('article'));
    expect(
      cardLink.compareDocumentPosition(saveBtn) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('shows in-progress books in the Continue Reading strip and syncs initial URL filters', async () => {
    const store = new Map<string, string>([
      ['book-progress-buku-1', JSON.stringify({ page: 4, total: 20, updatedAt: 100 })],
      ['book-progress-buku-2', JSON.stringify({ page: 9, total: 20, updatedAt: 200 })],
      ['book-progress-buku-3', JSON.stringify({ page: 19, total: 20, updatedAt: 300 })],
    ]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
      clear: () => store.clear(),
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            items: [
              { id: '1', slug: 'buku-1', title: 'Buku Pertama', coverUrl: '/c1.webp', pdfUrl: '/api/v1/books/buku-1/read', category: 'Dharma' },
              { id: '2', slug: 'buku-2', title: 'Buku Kedua', coverUrl: '/c2.webp', pdfUrl: '/api/v1/books/buku-2/read', category: 'Mantra' },
              { id: '3', slug: 'buku-3', title: 'Buku Selesai', coverUrl: '/c3.webp', pdfUrl: '/api/v1/books/buku-3/read', category: 'Dharma' },
            ],
            pagination: { page: 1, limit: 50, total: 3, pages: 1 },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    renderBooksPage();

    const strip = await screen.findByRole('region', { name: 'Lanjutkan Membaca' });
    const links = within(strip).getAllByRole('link');
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute('href', '/buku/buku-2');
    expect(links[1]).toHaveAttribute('href', '/buku/buku-1');
    expect(within(strip).getByText(/Hal\. 10 \/ 20/)).toBeInTheDocument();
  });

  it('hydrates search and category filters from URL query params', async () => {
    mockPaginatedBooks();
    renderBooksPage(undefined, ['/buku?search=Buku%20Dharma%2051&category=Kategori%20Terakhir']);

    expect(await screen.findByRole('heading', { name: 'Buku Dharma 51' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Cari buku' })).toHaveValue('Buku Dharma 51');
    expect(screen.queryByRole('heading', { name: 'Buku Dharma 1' })).not.toBeInTheDocument();
  });
});

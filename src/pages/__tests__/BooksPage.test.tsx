import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UnheadProvider, createHead } from '@unhead/react/client';
import { BooksPage } from '../BooksPage';

function renderBooksPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        retryDelay: 1,
      },
    },
  });

  const head = createHead();

  return render(
    <UnheadProvider head={head}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
          <BooksPage />
        </MemoryRouter>
      </QueryClientProvider>
    </UnheadProvider>,
  );
}

describe('BooksPage', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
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
});

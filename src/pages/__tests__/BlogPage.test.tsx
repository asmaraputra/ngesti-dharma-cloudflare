import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UnheadProvider, createHead } from '@unhead/react/client';
import { BlogPage } from '../BlogPage';

function renderBlogPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  const head = createHead();

  return render(
    <UnheadProvider head={head}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
          <BlogPage />
        </MemoryRouter>
      </QueryClientProvider>
    </UnheadProvider>,
  );
}

describe('BlogPage', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows empty state when article list is empty', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            items: [],
            pagination: { page: 1, limit: 12, total: 0, pages: 0 },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    renderBlogPage();

    expect(
      await screen.findByText('Belum ada artikel yang ditemukan.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Gagal memuat artikel')).not.toBeInTheDocument();
  });

  it('shows retry error state when article list fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ success: false, error: 'An internal error occurred' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    renderBlogPage();

    expect(await screen.findByText('Gagal memuat artikel')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Coba Lagi' })).toBeInTheDocument();
    expect(
      screen.queryByText('Belum ada artikel yang ditemukan.'),
    ).not.toBeInTheDocument();
  });
});

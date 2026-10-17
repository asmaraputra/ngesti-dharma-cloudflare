import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UnheadProvider, createHead } from '@unhead/react/client';
import { BlogPage } from '../BlogPage';

function HistoryControls() {
  const navigate = useNavigate();
  const location = useLocation();
  return <><button onClick={() => navigate(-1)}>Back</button><button onClick={() => navigate(1)}>Forward</button><output aria-label="Lokasi">{location.pathname}{location.search}</output></>;
}

function renderBlogPage(initialEntries = ['/blog']) {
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
        <MemoryRouter initialEntries={initialEntries}>
          <BlogPage />
          <HistoryControls />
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

  function mockEmptyArticles() {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({
      success: true, data: { items: [], pagination: { page: 1, limit: 12, total: 0, pages: 0 } },
    }), { headers: { 'Content-Type': 'application/json' } }));
  }

  it('keeps search input and requests in sync with Back and Forward', async () => {
    mockEmptyArticles();
    renderBlogPage(['/blog?search=dharma', '/blog?search=puja']);
    expect(screen.getByRole('textbox', { name: 'Cari artikel' })).toHaveValue('puja');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('textbox', { name: 'Cari artikel' })).toHaveValue('dharma');
    await waitFor(() => expect(fetch).toHaveBeenCalledWith(expect.stringContaining('search=dharma'), expect.anything()));
    fireEvent.click(screen.getByRole('button', { name: 'Forward' }));
    expect(screen.getByRole('textbox', { name: 'Cari artikel' })).toHaveValue('puja');
  });

  it('replaces search history instead of adding an entry for each edit', async () => {
    mockEmptyArticles();
    renderBlogPage(['/about', '/blog']);
    fireEvent.change(screen.getByRole('textbox', { name: 'Cari artikel' }), { target: { value: 'dharma' } });
    expect(screen.getByLabelText('Lokasi')).toHaveTextContent('/blog?search=dharma');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByLabelText('Lokasi')).toHaveTextContent('/about');
  });

  it('preserves scroll position when selecting a category', async () => {
    mockEmptyArticles();
    renderBlogPage();
    await screen.findByText('Belum ada artikel yang ditemukan');
    vi.mocked(window.scrollTo).mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Renungan' }));
    expect(screen.getByRole('button', { name: 'Renungan' })).toHaveAttribute('aria-pressed', 'true');
    expect(window.scrollTo).not.toHaveBeenCalled();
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
      await screen.findByText('Belum ada artikel yang ditemukan'),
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
      screen.queryByText('Belum ada artikel yang ditemukan'),
    ).not.toBeInTheDocument();
  });
});

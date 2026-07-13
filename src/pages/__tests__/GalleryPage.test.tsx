import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UnheadProvider, createHead } from '@unhead/react/client';
import { GalleryPage } from '../GalleryPage';

function renderGalleryPage() {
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
          <GalleryPage />
        </MemoryRouter>
      </QueryClientProvider>
    </UnheadProvider>,
  );
}

describe('GalleryPage', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps empty gallery separate from failures', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            items: [],
            pagination: { page: 1, limit: 24, total: 0, pages: 0 },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    renderGalleryPage();

    expect(await screen.findByText('Belum ada foto di galeri')).toBeInTheDocument();
    expect(screen.queryByText('Gagal memuat foto')).not.toBeInTheDocument();
  });

  it('shows retry on gallery load failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ success: false, error: 'An internal error occurred' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    renderGalleryPage();

    expect(await screen.findByText('Gagal memuat foto')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Coba Lagi' })).toBeInTheDocument();
    expect(screen.queryByText('Belum ada foto di galeri')).not.toBeInTheDocument();
  });
});

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
        <MemoryRouter>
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
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            success: true,
            data: String(input).includes('random=1')
              ? []
              : {
                  items: [],
                  pagination: { page: 1, limit: 10, total: 0, pages: 0 },
                },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    renderGalleryPage();

    expect(await screen.findByText('Belum ada foto di galeri')).toBeInTheDocument();
    expect(screen.queryByText('Gagal memuat foto')).not.toBeInTheDocument();
  });

  it('shows retry on gallery load failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({ success: false, error: 'An internal error occurred' }),
          { status: 500, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    renderGalleryPage();

    expect(await screen.findByText('Gagal memuat foto')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Coba Lagi Memuat Galeri' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Belum ada foto di galeri')).not.toBeInTheDocument();
  });

  it('keeps the collection visible on desktop and scrolls to it from the teaser link', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      const data = url.includes('random=1')
        ? []
        : {
            items: [],
            pagination: { page: 1, limit: 10, total: 0, pages: 0 },
          };

      return Promise.resolve(
        new Response(JSON.stringify({ success: true, data }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    });

    renderGalleryPage();

    const collection = await screen.findByRole('region', { name: 'Semua momen' });
    expect(collection).not.toHaveClass('md:hidden');

    const scrollIntoView = vi.fn();
    collection.scrollIntoView = scrollIntoView;
    fireEvent.click(screen.getByRole('button', { name: 'Lihat Semua Momen' }));

    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
  });

  it('replaces the grid with 10 photos from the selected numbered page', async () => {
    const makeItems = (page: number) =>
      Array.from({ length: 10 }, (_, index) => ({
        id: `${page}-${index + 1}`,
        src: `https://example.com/${page}-${index + 1}.jpg`,
        alt: `Halaman ${page} foto ${index + 1}`,
        title: '',
      }));

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      const data = url.includes('random=1')
        ? []
        : {
            items: makeItems(url.includes('page=2') ? 2 : 1),
            pagination: {
              page: url.includes('page=2') ? 2 : 1,
              limit: 10,
              total: 190,
              pages: 19,
            },
          };

      return Promise.resolve(
        new Response(JSON.stringify({ success: true, data }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    });

    renderGalleryPage();

    expect(await screen.findByAltText('Halaman 1 foto 1')).toBeInTheDocument();
    const collectionButtons = within(
      screen.getByRole('region', { name: 'Semua momen' }),
    ).getAllByRole('button', { name: /^Buka foto:/ });
    expect(collectionButtons).toHaveLength(10);
    collectionButtons.forEach((button) => expect(button).toHaveClass('aspect-square'));
    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/gallery?limit=10&page=1'),
      expect.anything(),
    );
    expect(screen.getByRole('button', { name: 'Halaman 5' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Halaman 19' })).toBeInTheDocument();
    expect(screen.getByText('…')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Halaman 2' }));

    expect(await screen.findByAltText('Halaman 2 foto 1')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByAltText('Halaman 1 foto 1')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Halaman 2' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    });
  });

  it('exposes the random desktop moments as expandable image buttons', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      const data = url.includes('random=1')
        ? [
            {
              id: 'random-1',
              src: 'https://example.com/random-1.jpg',
              alt: 'Momen acak pertama',
              title: 'Persembahyangan bersama',
            },
            {
              id: 'random-2',
              src: 'https://example.com/random-2.jpg',
              alt: 'Momen acak kedua',
              title: 'Kebersamaan umat',
            },
            {
              id: 'random-3',
              src: 'https://example.com/random-3.jpg',
              alt: 'Momen acak ketiga',
              title: 'Persiapan upacara',
            },
          ]
        : {
            items: [],
            pagination: { page: 1, limit: 10, total: 0, pages: 0 },
          };

      return Promise.resolve(
        new Response(JSON.stringify({ success: true, data }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    });

    renderGalleryPage();

    const moment = await screen.findByRole('button', {
      name: 'Buka foto: Momen acak pertama',
    });
    const siblingMoment = screen.getByRole('button', {
      name: 'Buka foto: Momen acak kedua',
    });
    expect(moment).toHaveAttribute('data-expanded', 'false');
    expect(moment).toHaveStyle({ flexGrow: '1', flexBasis: '0px' });

    fireEvent.mouseEnter(moment);
    expect(moment).toHaveAttribute('data-expanded', 'true');
    expect(moment).toHaveStyle({ flexGrow: '1' });
    await waitFor(() => {
      expect(moment.style.flex).toBe('');
      expect(moment).toHaveStyle({ flexGrow: '2', flexBasis: '0px' });
      expect(siblingMoment).toHaveStyle({ flexGrow: '0.5', flexBasis: '0px' });
    });

    fireEvent.mouseLeave(moment);
    expect(moment).toHaveAttribute('data-expanded', 'false');
  });
});

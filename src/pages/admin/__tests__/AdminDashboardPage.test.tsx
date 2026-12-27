import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AdminDashboardPage } from '../AdminDashboardPage';
import { api } from '@/lib/api-client';

vi.mock('@/lib/api-client', () => ({ api: vi.fn() }));

describe('AdminDashboardPage', () => {
  it('reviews uncategorized articles using their existing edit routes and searches authors', async () => {
    vi.mocked(api).mockResolvedValue({ items: [
      { slug: 'a', title: 'Artikel tanpa kategori', author: 'Sari', category: '', status: 'published', date: '2026-10-01' },
      { slug: 'b', title: 'Artikel berkategori', author: 'Dharma', category: 'Tradisi', status: 'published', date: '2026-10-02' },
    ] });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><AdminDashboardPage /></MemoryRouter></QueryClientProvider>);
    fireEvent.click(await screen.findByRole('button', { name: 'Tinjau kategori' }));
    expect(screen.queryByText('Artikel berkategori')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Edit artikel Artikel tanpa kategori' })).toHaveAttribute('href', '/admin/edit-article/a');
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cari artikel' }), { target: { value: 'sari' } });
    expect(screen.getByText('Artikel tanpa kategori')).toBeInTheDocument();
  });

  it('offers retry when the article request fails instead of showing an empty collection', async () => {
    vi.mocked(api).mockRejectedValueOnce(new Error('Network unavailable'));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={queryClient}><MemoryRouter><AdminDashboardPage /></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByRole('alert')).toHaveTextContent('Gagal memuat artikel.');
    expect(screen.queryByText('Tidak ada artikel.')).not.toBeInTheDocument();
    vi.mocked(api).mockResolvedValueOnce({ items: [] });
    fireEvent.click(screen.getByRole('button', { name: 'Coba Lagi' }));
    expect(await screen.findByText('Tidak ada artikel.')).toBeInTheDocument();
  });

  it('combines title search with publication status without changing the source counts', async () => {
    vi.mocked(api).mockResolvedValue({ items: [
      { slug: 'tradisi', title: 'Tradisi Galungan', status: 'published', author: 'Dharma', date: '2026-10-01' },
      { slug: 'renungan', title: 'Renungan Dharma', status: 'draft', author: 'Dharma', date: '2026-10-02' },
    ] });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={queryClient}><MemoryRouter><AdminDashboardPage /></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByText('Tradisi Galungan')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Draf/ }));
    expect(screen.queryByText('Tradisi Galungan')).not.toBeInTheDocument();
    expect(screen.getByText('Renungan Dharma')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cari artikel' }), { target: { value: 'galungan' } });
    expect(screen.getByText('Tidak ada artikel yang sesuai.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Semua/ }));
    expect(screen.getByText('Tradisi Galungan')).toBeInTheDocument();
    expect(screen.queryByText('Renungan Dharma')).not.toBeInTheDocument();
    expect(screen.getByText('Menampilkan 1 dari 2 artikel')).toBeInTheDocument();
  });

  it('loads admin articles from the v1 API', async () => {
    vi.mocked(api).mockResolvedValue({
      items: [],
      pagination: { page: 1, limit: 50, total: 0, pages: 0 },
    });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <AdminDashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Tidak ada artikel.')).toBeInTheDocument();
    expect(api).toHaveBeenCalledWith('/api/v1/articles?include_drafts=true');
  });

  it('keeps draft badge styling consistent across viewports and handles missing author', async () => {
    vi.mocked(api).mockResolvedValue({ items: [
      { slug: 'draf-tanpa-penulis', title: 'Draf Polos', author: '', status: 'draft', date: '2026-10-03' },
    ] });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={queryClient}><MemoryRouter><AdminDashboardPage /></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByText('Draf Polos')).toBeInTheDocument();
    const badges = screen.getAllByText('Draf');
    for (const badge of badges) {
      expect(badge).toHaveClass('bg-brand-soft', 'text-brand-text-muted');
      expect(badge).not.toHaveClass('bg-brand-tint', 'text-brand-primary');
    }
    expect(screen.queryByText(/·\s*(2026-10-03|3 Okt 2026)/)).not.toBeInTheDocument();
    expect(screen.getAllByText('3 Okt 2026').length).toBeGreaterThan(0);
    expect(screen.getByText('-')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Aksi' })).toHaveClass('md:w-[148px]');
    expect(screen.getByRole('columnheader', { name: 'Judul artikel' })).toHaveAttribute('scope', 'col');
  });

  it('closes AdminActionMenu on outside pointerdown when no dialog is open', async () => {
    vi.mocked(api).mockResolvedValue({ items: [
      { slug: 'uji-menu', title: 'Artikel Uji', author: 'Sari', status: 'published', date: '2026-10-04' },
    ] });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={queryClient}><MemoryRouter><AdminDashboardPage /></MemoryRouter></QueryClientProvider>);
    const summary = await screen.findByLabelText('Aksi artikel Artikel Uji');
    const details = summary.closest('details')!;
    fireEvent.click(summary);
    expect(details).toHaveAttribute('open');
    fireEvent.pointerDown(document.body);
    expect(details).not.toHaveAttribute('open');
  });
});

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, uploadFormData } from '@/lib/api-client';
import { AdminBooksPage } from '../AdminBooksPage';

vi.mock('@/lib/api-client', () => ({ api: vi.fn(), uploadFormData: vi.fn() }));
vi.mock('@/components/ui/goey-toaster', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const book = { id: 'dharma', slug: 'dharma', title: 'Dharma', status: 'published', coverKey: 'books/covers/old.webp', pdfKey: 'books/pdf/old.pdf', coverUrl: '/cover' };
const uploaded = { key: 'books/pdf/new.pdf', url: '/new.pdf', size: 100, type: 'application/pdf' };

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><AdminBooksPage /></MemoryRouter></QueryClientProvider>);
}

async function editBook() {
  renderPage();
  fireEvent.click(await screen.findByRole('button', { name: 'Edit buku Dharma' }));
}

function selectPdf() {
  const input = document.querySelector<HTMLInputElement>('input[type="file"][accept="application/pdf"]');
  if (!input) throw new Error('PDF picker missing');
  fireEvent.change(input, { target: { files: [new File(['%PDF-1.7'], 'new.pdf', { type: 'application/pdf' })] } });
}

describe('book management workflow', () => {
  beforeEach(() => {
    vi.mocked(api).mockReset().mockResolvedValue({ items: [book], pagination: { page: 1, pages: 1, limit: 50, total: 1 } });
    vi.mocked(uploadFormData).mockReset();
  });

  it('keeps save disabled during a replacement upload and then saves the new PDF', async () => {
    let finish!: (value: typeof uploaded) => void;
    vi.mocked(uploadFormData).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    await editBook();
    selectPdf();
    expect(screen.getByRole('button', { name: 'Simpan Buku' })).toBeDisabled();
    await act(async () => finish(uploaded));
    expect(screen.getByRole('button', { name: 'Simpan Buku' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Buku' }));
    await waitFor(() => expect(vi.mocked(api).mock.calls.find(([, options]) => options?.method === 'PUT')?.[1]?.body).toContain('books/pdf/new.pdf'));
  });

  it('does not attach an upload from a dismissed editor to the next editor', async () => {
    let finish!: (value: typeof uploaded) => void;
    vi.mocked(uploadFormData).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    await editBook();
    selectPdf();
    const signal = vi.mocked(uploadFormData).mock.calls[0][2]?.signal;
    fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
    expect(signal?.aborted).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Tambah buku/i }));
    await act(async () => finish(uploaded));
    expect(screen.getAllByPlaceholderText('Belum ada file').every((input) => (input as HTMLInputElement).value === '')).toBe(true);
  });

  it('loads the next admin page and makes its books searchable', async () => {
    vi.mocked(api).mockImplementation(async (path) => {
      const second = new URL(String(path), 'http://localhost').searchParams.get('page') === '2';
      return { items: second ? [{ ...book, id: 'veda', slug: 'veda', title: 'Veda' }] : [book], pagination: { page: second ? 2 : 1, pages: 2, limit: 50, total: 51 } };
    });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Muat Lebih Banyak Buku' }));
    await screen.findByRole('heading', { name: 'Veda' });
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cari buku' }), { target: { value: 'veda' } });
    expect(screen.getByRole('heading', { name: 'Veda' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Dharma' })).not.toBeInTheDocument();
  });

  it('keeps loaded books available after a next-page failure and offers retry', async () => {
    let failed = true;
    vi.mocked(api).mockImplementation(async (path) => {
      if (new URL(String(path), 'http://localhost').searchParams.get('page') === '2') {
        if (failed) throw new Error('Network error');
        return { items: [{ ...book, id: 'veda', slug: 'veda', title: 'Veda' }], pagination: { page: 2, pages: 2, total: 51, limit: 50 } };
      }
      return { items: [book], pagination: { page: 1, pages: 2, total: 51, limit: 50 } };
    });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Muat Lebih Banyak Buku' }));
    await screen.findByRole('alert');
    expect(screen.getByRole('heading', { name: 'Dharma' })).toBeInTheDocument();
    failed = false;
    fireEvent.click(screen.getByRole('button', { name: 'Coba muat lagi' }));
    expect(await screen.findByRole('heading', { name: 'Veda' })).toBeInTheDocument();
  });

  it('follows the typed title until the admin explicitly edits the slug', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /Tambah buku/i }));
    const dialog = within(screen.getByRole('dialog'));
    for (const title of ['D', 'Dh', 'Dharma']) fireEvent.change(dialog.getByLabelText('Judul'), { target: { value: title } });
    expect(dialog.getByLabelText('Slug')).toHaveValue('dharma');
    fireEvent.change(dialog.getByLabelText('Slug'), { target: { value: 'tautan-pilihan' } });
    fireEvent.change(dialog.getByLabelText('Judul'), { target: { value: 'Dharma Baru' } });
    expect(dialog.getByLabelText('Slug')).toHaveValue('tautan-pilihan');
  });

  it('does not close a different editor when an earlier save finishes', async () => {
    let finish!: (value: typeof book) => void;
    vi.mocked(api).mockImplementation(async (_path, options) => {
      if (options?.method === 'PUT') return new Promise((resolve) => { finish = resolve; });
      return { items: [book, { ...book, id: 'veda', slug: 'veda', title: 'Veda' }], pagination: { page: 1, pages: 1, total: 2, limit: 50 } };
    });
    await editBook();
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Buku' }));
    await waitFor(() => expect(finish).toBeDefined());
    fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit buku Veda' }));
    await act(async () => finish(book));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText('Judul')).toHaveValue('Veda');
  });
});

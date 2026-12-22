import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api-client';
import { CategorySuggestButton } from '../CategorySuggestButton';
import { QualityCheckPanel } from '../QualityCheckPanel';

vi.mock('@/lib/api-client', () => ({ api: vi.fn() }));
vi.mock('@/components/ui/goey-toaster', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('Admin Gemini Decision components', () => {
  beforeEach(() => {
    vi.mocked(api).mockReset();
  });

  it('applies a suggested category on explicit admin click', async () => {
    const onSelect = vi.fn();
    vi.mocked(api).mockResolvedValue({
      status: 'suggested',
      suggestedCategory: 'Upacara',
      fitsProbability: 0.91,
      ambiguous: false,
      options: [{ category: 'Upacara', probability: 0.91 }],
    });

    renderWithQuery(
      <CategorySuggestButton
        title="Upacara Purnama"
        content="Rangkaian doa bersama."
        contentKind="artikel"
        onSelect={onSelect}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sarankan kategori' }));
    const applyBtn = await screen.findByRole('button', { name: 'Terapkan: Upacara' });
    fireEvent.click(applyBtn);
    expect(onSelect).toHaveBeenCalledWith('Upacara');
  });

  it('shows selectable options when category suggestion is ambiguous', async () => {
    const onSelect = vi.fn();
    vi.mocked(api).mockResolvedValue({
      status: 'ambiguous',
      suggestedCategory: 'Filosofi',
      fitsProbability: 0.81,
      ambiguous: true,
      options: [
        { category: 'Filosofi', probability: 0.45 },
        { category: 'Upacara', probability: 0.4 },
      ],
    });

    renderWithQuery(
      <CategorySuggestButton
        title="Filosofi Upacara"
        content="Makna mendalam dari ritual."
        contentKind="buku"
        onSelect={onSelect}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sarankan kategori' }));
    await screen.findByText(/Pilihan masih berimbang/i);
    fireEvent.click(screen.getByRole('button', { name: /Upacara \(40%\)/ }));
    await waitFor(() => expect(onSelect).toHaveBeenCalledWith('Upacara'));
  });

  it('renders quality gate summary and individual checks', () => {
    render(
      <QualityCheckPanel
        heading="Kesiapan artikel"
        result={{
          overall: 'review',
          score: 1.3,
          maxScore: 2,
          checks: [
            {
              id: 'is_complete',
              label: 'Kelengkapan isi',
              status: 'pass',
              probability: 0.9,
              detail: 'Isi artikel tampak utuh.',
            },
            {
              id: 'no_placeholder',
              label: 'Bebas teks sementara',
              status: 'warn',
              probability: 0.52,
              detail: 'Pastikan tidak ada catatan internal.',
            },
          ],
        }}
      />,
    );

    expect(screen.getByText('Perlu tinjauan')).toBeInTheDocument();
    expect(screen.getByText('Skor 1.3 / 2.0')).toBeInTheDocument();
    expect(screen.getByText('Kelengkapan isi')).toBeInTheDocument();
    expect(screen.getByText('52%')).toBeInTheDocument();
  });
});

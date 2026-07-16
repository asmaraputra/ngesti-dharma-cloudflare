import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AdminDashboardPage } from '../AdminDashboardPage';
import { api } from '@/lib/api-client';

vi.mock('@/lib/api-client', () => ({ api: vi.fn() }));

describe('AdminDashboardPage', () => {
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
        <MemoryRouter
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <AdminDashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Tidak ada artikel.')).toBeInTheDocument();
    expect(api).toHaveBeenCalledWith('/api/v1/articles?include_drafts=true');
  });
});

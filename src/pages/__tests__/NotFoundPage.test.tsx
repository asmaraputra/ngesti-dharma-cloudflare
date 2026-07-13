import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { UnheadProvider, createHead } from '@unhead/react/client';
import { NotFoundPage } from '../NotFoundPage';

describe('NotFoundPage', () => {
  it('offers home recovery without application-failure copy', () => {
    const head = createHead();

    render(
      <UnheadProvider head={head}>
        <MemoryRouter future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
          <NotFoundPage />
        </MemoryRouter>
      </UnheadProvider>,
    );

    expect(
      screen.getByRole('heading', { name: 'Halaman tidak ditemukan' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ke Beranda' })).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.getByRole('button', { name: 'Halaman Sebelumnya' })).toBeInTheDocument();
    expect(
      screen.queryByText(/Laporan sudah dikirim/i),
    ).not.toBeInTheDocument();
  });
});

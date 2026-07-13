import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import SiteFooter from '../SiteFooter';

describe('SiteFooter', () => {
  it('lists all five primary public routes', () => {
    render(
      <MemoryRouter future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
        <SiteFooter />
      </MemoryRouter>,
    );

    const nav = screen.getByRole('navigation', { name: 'Footer navigation' });
    expect(nav).toBeInTheDocument();

    for (const [label, href] of [
      ['Home', '/'],
      ['Blog', '/blog'],
      ['Gallery', '/gallery'],
      ['Buku', '/buku'],
      ['About', '/about'],
    ] as const) {
      expect(screen.getByRole('link', { name: label })).toHaveAttribute('href', href);
    }

    expect(
      screen.getByRole('link', { name: 'Kebijakan Privasi' }),
    ).toHaveAttribute('href', '/privacy');
  });
});

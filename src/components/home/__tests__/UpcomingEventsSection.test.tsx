import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { UpcomingEventsSection } from '../UpcomingEventsSection';

describe('UpcomingEventsSection', () => {
  it('uses plain pagination buttons without tab roles', () => {
    // Embla measures container width in layout; jsdom has none.
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(200);

    render(<UpcomingEventsSection />);

    expect(
      screen.getByRole('heading', { name: 'Agenda & Upacara Terdekat' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();

    const pagination = screen.queryByRole('group', {
      name: 'Navigasi halaman agenda',
    });
    if (pagination) {
      const buttons = screen.getAllByRole('button', { name: /Ke halaman/ });
      expect(buttons.length).toBeGreaterThan(0);
      expect(buttons[0]).not.toHaveAttribute('role', 'tab');
    }
  });
});

import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import SiteHeader from '../SiteHeader';

afterEach(() => { vi.restoreAllMocks(); Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 }); });

it('reveals the header on keyboard focus and keeps it visible while focus stays inside', () => {
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => { callback(0); return 0; });
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
  render(<MemoryRouter><SiteHeader /></MemoryRouter>);
  const header = screen.getByRole('banner');
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 200 });
  fireEvent.scroll(window);
  expect(header).toHaveAttribute('data-visible', 'false');
  act(() => screen.getByRole('link', { name: 'Pura Ngesti Dharma - Kembali ke Beranda' }).focus());
  expect(header).toHaveAttribute('data-visible', 'true');
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 400 });
  fireEvent.scroll(window);
  expect(header).toHaveAttribute('data-visible', 'true');
  act(() => (document.activeElement as HTMLElement).blur());
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 600 });
  fireEvent.scroll(window);
  expect(header).toHaveAttribute('data-visible', 'false');
});

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MobilePageReader } from '../MobilePageReader';

describe('mobile page navigation', () => {
  it('shows the current page and jumps using one-based page numbers', () => {
    const jump = vi.fn();
    render(<MobilePageReader pageImages={[]} numPages={300} currentPage={148} onFlipPrev={vi.fn()} onFlipNext={vi.fn()} onJumpToPage={jump} />);
    const input = screen.getByRole('spinbutton', { name: 'Nomor halaman' });
    expect(input).toHaveValue(149);
    expect(screen.getByText('/ 300')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: '200' } });
    fireEvent.submit(input.closest('form')!);
    expect(jump).toHaveBeenCalledWith(199);
  });

  it('rejects invalid destinations and keeps navigation available when zoom controls are collapsed', () => {
    const jump = vi.fn();
    render(<MobilePageReader pageImages={[]} numPages={3} currentPage={0} onFlipPrev={vi.fn()} onFlipNext={vi.fn()} onJumpToPage={jump} />);
    const input = screen.getByRole('spinbutton', { name: 'Nomor halaman' });
    for (const value of ['', '0', '4', '1.5']) {
      fireEvent.change(input, { target: { value } });
      fireEvent.submit(input.closest('form')!);
    }
    expect(jump).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Sembunyikan toolbar' }));
    expect(input).toBeVisible();
    expect(screen.getByRole('button', { name: 'Halaman berikutnya' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Halaman sebelumnya' })).toBeDisabled();
  });
});

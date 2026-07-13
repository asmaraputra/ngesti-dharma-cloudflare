import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageLoader } from '../PageLoader';

describe('PageLoader', () => {
  it('exposes an accessible loading status', () => {
    render(<PageLoader />);

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Memuat halaman…');
  });
});

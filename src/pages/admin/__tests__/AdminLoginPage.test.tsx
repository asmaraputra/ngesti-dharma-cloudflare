import { render, screen, fireEvent } from '@testing-library/react';
import { forwardRef } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminLoginPage } from '../AdminLoginPage';

// react-google-recaptcha's default export is a forwardRef component (the page
// attaches a ref via recaptchaRef). Mock it with forwardRef so presence/absence
// assertions work and no spurious ref warning is emitted. The lazy import
// resolves to this module's default export.
vi.mock('react-google-recaptcha', () => ({
  default: forwardRef<{ reset: () => void }, { sitekey: string }>((props, _ref) => (
    <div data-testid="recaptcha" data-sitekey={props.sitekey} />
  )),
}));

function renderPage(siteKey = 'test-site-key') {
  vi.stubEnv('VITE_RECAPTCHA_SITE_KEY', siteKey);
  return render(
    <MemoryRouter>
      <AdminLoginPage />
    </MemoryRouter>,
  );
}

describe('AdminLoginPage', () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
  });

  it('does not mount reCAPTCHA until the password field is focused/edited', () => {
    renderPage();
    expect(screen.queryByTestId('recaptcha')).not.toBeInTheDocument();
  });

  it('mounts reCAPTCHA after the user types in the password field', async () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(/kata sandi/i), {
      target: { value: 'x' },
    });
    // reCAPTCHA loads via React.lazy → the Suspense fallback resolves async.
    expect(await screen.findByTestId('recaptcha')).toBeInTheDocument();
  });

  it('shows the configuration error when the site key is missing', () => {
    renderPage('');
    expect(screen.getByText('Kesalahan Konfigurasi CAPTCHA')).toBeInTheDocument();
    expect(screen.queryByTestId('recaptcha')).not.toBeInTheDocument();
  });
});

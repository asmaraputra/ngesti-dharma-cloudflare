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

function mockLoginConfig(recaptchaEnabled: boolean) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/admin/login-config')) {
        return new Response(
          JSON.stringify({ success: true, data: { recaptchaEnabled } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 404 });
    }),
  );
}

function renderPage(siteKey = 'test-site-key') {
  vi.stubEnv('VITE_RECAPTCHA_SITE_KEY', siteKey);
  return render(
    <MemoryRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <AdminLoginPage />
    </MemoryRouter>,
  );
}

describe('AdminLoginPage', () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    mockLoginConfig(true);
  });

  it('mounts reCAPTCHA as soon as the server requires it', async () => {
    renderPage();
    expect(await screen.findByTestId('recaptcha')).toBeInTheDocument();
  });

  it('shows the configuration error when the site key is missing', async () => {
    renderPage('');
    expect(
      await screen.findByText('Kesalahan Konfigurasi CAPTCHA'),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('recaptcha')).not.toBeInTheDocument();
  });

  it('skips CAPTCHA when server sets recaptchaEnabled false', async () => {
    mockLoginConfig(false);
    renderPage();
    fireEvent.change(await screen.findByLabelText(/^Kata Sandi$/i), {
      target: { value: 'secret' },
    });
    expect(screen.queryByTestId('recaptcha')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /masuk/i })).not.toBeDisabled();
  });
});

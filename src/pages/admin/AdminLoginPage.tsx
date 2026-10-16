import { useEffect, useState, useRef, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAdminStore } from '@/stores/admin-store';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/goey-toaster';
import { api } from '@/lib/api-client';
import type { ReCAPTCHA } from 'react-google-recaptcha';

// Keep the package out of the login chunk while showing the widget as soon as
// the server confirms it is required.
const ReCAPTCHAComponent = lazy(() => import('react-google-recaptcha'));

const LOGO_SRC =
  'https://ngesti-dharma.com/cdn-cgi/image/w=112,h=112,q=85,f=auto,fit=contain/https://ngesti-dharma.com/body/Icon-Site-Gold.png';

export function AdminLoginPage() {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [recaptchaToken, setRecaptchaToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  // Match worker RECAPTCHA_ENABLED (prod may be "false" while VITE site key still exists).
  const [recaptchaEnabled, setRecaptchaEnabled] = useState(true);
  const [configLoaded, setConfigLoaded] = useState(false);
  const navigate = useNavigate();
  const login = useAdminStore((state) => state.login);
  const siteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
  const recaptchaRef = useRef<ReCAPTCHA>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/login-config', { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) throw new Error('config');
        const json = (await res.json()) as {
          success?: boolean;
          data?: { recaptchaEnabled?: boolean };
        };
        if (!cancelled) {
          setRecaptchaEnabled(json.data?.recaptchaEnabled !== false);
        }
      })
      .catch(() => {
        // Fail closed: keep captcha if site key exists when config is unreachable.
        if (!cancelled) setRecaptchaEnabled(Boolean(siteKey));
      })
      .finally(() => {
        if (!cancelled) setConfigLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [siteKey]);

  const captchaRequired = configLoaded && recaptchaEnabled;
  const captchaMisconfigured = captchaRequired && !siteKey;
  const canSubmit =
    configLoaded &&
    !captchaMisconfigured &&
    password.length > 0 &&
    (!captchaRequired || Boolean(recaptchaToken));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (captchaRequired && !recaptchaToken) {
      toast.error('Selesaikan verifikasi CAPTCHA.');
      return;
    }

    setIsLoading(true);
    try {
      await api('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({
          password,
          recaptchaToken: recaptchaToken || undefined,
        }),
      });
      toast.success('Berhasil masuk!');
      login();
      navigate('/admin/dashboard');
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Gagal masuk. Periksa kata sandi dan coba lagi.',
      );
      setRecaptchaToken(null);
      recaptchaRef.current?.reset();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-svh bg-brand-soft lg:grid lg:grid-cols-2">
      {/* Identity panel */}
      <aside className="relative hidden min-h-svh overflow-hidden border-b-4 border-brand-highlight bg-brand-primary text-white lg:flex lg:flex-col">
        {/* Brand identity */}
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-12 text-center">
          <img
            src={LOGO_SRC}
            alt=""
            className="mb-6 h-16 w-16"
            width={64}
            height={64}
          />
          <p className="font-display text-[2.35rem] font-semibold leading-none tracking-[0.06em] text-white xl:text-5xl">
            Pura Ngesti Dharma
          </p>
          <p className="mt-3 font-display text-sm font-semibold uppercase tracking-[0.42em] text-brand-highlight">
            Admin
          </p>
          <p className="mt-8 max-w-xs font-display text-lg leading-relaxed text-brand-inverse-muted xl:text-xl">
            Menjaga tradisi, merawat spiritualitas.
          </p>
          <div
            className="mt-8 h-px w-16 bg-brand-highlight"
            aria-hidden
          />
        </div>

        <p className="relative z-10 pb-10 text-center text-[11px] tracking-[0.18em] text-brand-inverse-muted">
          Sumberjo · Banyuwangi · Jawa Timur
        </p>
      </aside>

      {/* Sign-in form */}
      <div className="relative flex min-h-svh items-center justify-center overflow-hidden px-4 py-12 sm:px-8 lg:min-h-0">
        <div className="relative w-full max-w-[28rem]">
          <div className="relative overflow-hidden rounded-lg border border-brand-border bg-brand-surface px-8 pb-8 pt-10 shadow-soft sm:px-11 sm:pb-9 sm:pt-12">
            {/* Form heading */}
            <header className="relative mb-8 text-center sm:mb-9">
              <div className="mb-3 flex items-center justify-center gap-2.5">
                <img
                  src={LOGO_SRC}
                  alt=""
                  className="h-9 w-9 sm:h-10 sm:w-10"
                  width={40}
                  height={40}
                />
                <p className="font-display text-xl font-semibold leading-none tracking-wide text-brand-primary sm:text-2xl">
                  Pura Ngesti Dharma
                </p>
              </div>
              <div className="flex items-center justify-center gap-2.5">
                <span
                  className="h-px w-6 bg-gradient-to-r from-transparent to-brand-primary/70"
                  aria-hidden
                />
                <p className="font-display text-xs font-semibold uppercase tracking-[0.38em] text-brand-primary">
                  Admin
                </p>
                <span className="text-[8px] text-brand-primary" aria-hidden>
                  ◆
                </span>
                <p className="font-display text-xs font-semibold uppercase tracking-[0.38em] text-brand-primary">
                  Access
                </p>
                <span
                  className="h-px w-6 bg-gradient-to-l from-transparent to-brand-primary/70"
                  aria-hidden
                />
              </div>
              <h1 className="sr-only">Masuk Admin</h1>
              <p className="mt-4 text-sm text-brand-text-muted">
                {captchaRequired
                  ? 'Selesaikan verifikasi untuk melanjutkan.'
                  : 'Masukkan kata sandi admin.'}
              </p>
            </header>

            <form onSubmit={handleSubmit} className="relative space-y-5">
              <div className="space-y-2">
                <Label
                  htmlFor="password"
                  className="text-xs font-medium uppercase tracking-[0.18em] text-brand-text-muted"
                >
                  Kata Sandi
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    required
                    className="h-[3.15rem] rounded-lg border border-brand-border bg-brand-surface px-3.5 pr-12 text-[15px] text-brand-text placeholder:text-brand-text-muted focus-visible:border-brand-primary focus-visible:ring-2 focus-visible:ring-brand-primary/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-brand-primary transition-colors hover:bg-brand-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40"
                    aria-label={
                      showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden />
                    )}
                  </button>
                </div>
              </div>

              {captchaRequired ? (
                <div className="flex justify-center py-0.5">
                  {captchaMisconfigured ? (
                    <div className="w-full rounded-lg border border-red-200 bg-red-50 p-4 text-center text-red-700">
                      <p className="font-semibold">Kesalahan Konfigurasi CAPTCHA</p>
                      <p className="text-sm">
                        Kunci situs tidak ditemukan. Periksa file .env.local.
                      </p>
                    </div>
                  ) : (
                    <Suspense
                      fallback={
                        <div
                          className="flex items-center justify-center"
                          style={{ height: '78px' }}
                          aria-label="Memuat reCAPTCHA"
                        />
                      }
                    >
                      <ReCAPTCHAComponent
                        ref={recaptchaRef}
                        sitekey={siteKey}
                        onChange={(token) => setRecaptchaToken(token)}
                      />
                    </Suspense>
                  )}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={isLoading || !canSubmit}
                className="flex h-[3.15rem] w-full items-center justify-center gap-2 rounded-full bg-brand-primary text-sm font-semibold text-white transition-[background-color,transform] hover:bg-brand-primary-hover active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-brand-surface"
              >
                {isLoading ? 'Sedang masuk…' : 'Masuk'}
                {!isLoading ? (
                  <span className="text-base leading-none opacity-80" aria-hidden>
                    ›
                  </span>
                ) : null}
              </button>
            </form>

            <p className="relative mt-7 text-center text-xs tracking-[0.14em] text-brand-text-muted">
              Sumberjo · Banyuwangi · Jawa Timur
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

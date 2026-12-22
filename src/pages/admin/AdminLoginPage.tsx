import { useEffect, useState, useRef, lazy, Suspense } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CircleAlert, Eye, EyeOff } from 'lucide-react';
import { useAdminStore } from '@/stores/admin-store';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/goey-toaster';
import { api } from '@/lib/api-client';
import { OptimizedImage } from '@/components/OptimizedImage';
import { HERO_IMAGE_URL } from '@/components/home/constants';
import type { ReCAPTCHA } from 'react-google-recaptcha';

// Keep the package out of the login chunk while showing the widget as soon as
// the server confirms it is required.
const ReCAPTCHAComponent = lazy(() => import('react-google-recaptcha'));

export function AdminLoginPage() {
  const [loginError, setLoginError] = useState('');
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

    setLoginError('');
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
      const message = error instanceof Error ? error.message : 'Gagal masuk. Periksa kata sandi dan coba lagi.';
      setLoginError(message);
      toast.error(message);
      setRecaptchaToken(null);
      recaptchaRef.current?.reset();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-svh bg-brand-background lg:grid lg:grid-cols-[5fr_7fr]">
      <aside className="hidden min-h-svh flex-col justify-between gap-12 border-r-4 border-brand-highlight bg-brand-primary p-10 text-white lg:flex xl:p-14">
        <div>
          <p className="text-2xl font-bold">Ngesti Dharma</p>
          <p className="mt-1 text-xs font-semibold tracking-widest text-brand-inverse-muted">ADMINISTRASI PURA</p>
        </div>
        <div className="space-y-6">
          <h2 className="text-3xl font-bold leading-tight xl:text-[40px]">Menjaga tradisi.<br />Merawat spiritualitas.</h2>
          <p className="text-base text-brand-inverse-muted">Ruang pengelolaan untuk merawat cerita, pengetahuan, dan kebersamaan umat.</p>
          <figure>
            <OptimizedImage src={HERO_IMAGE_URL} alt="Dokumentasi Pura Ngesti Dharma di Banyuwangi" width={768} height={512} sizes="(min-width: 1024px) 42vw, 100vw" className="aspect-[3/2] w-full rounded-lg" />
            <figcaption className="mt-3 text-xs text-brand-inverse-muted">Tradisi yang hidup, untuk generasi berikutnya.</figcaption>
          </figure>
        </div>
        <p className="text-xs text-brand-inverse-muted">Sumberjo, Jambewangi · Banyuwangi</p>
      </aside>

      <div className="flex min-h-svh flex-col">
        <div className="border-b-4 border-brand-highlight bg-brand-primary px-5 py-6 text-white lg:hidden">
          <p className="text-xl font-bold">Ngesti Dharma</p>
          <p className="mt-1 text-xs font-medium tracking-wider text-brand-inverse-muted">ADMINISTRASI PURA</p>
        </div>
        <div className="flex flex-1 flex-col px-4 pb-6 sm:px-8 lg:px-12 xl:px-16">
          <Link to="/" className="my-5 inline-flex min-h-11 w-fit items-center gap-2 rounded-sm text-sm font-semibold text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary lg:my-8">
            <ArrowLeft className="h-4 w-4" aria-hidden />Kembali ke website
          </Link>
          <main className="flex flex-1 items-center justify-center py-6 lg:py-10">
            <div className="w-full max-w-[400px] space-y-6">
              <header className="space-y-3">
                <p className="text-xs font-semibold tracking-wider text-brand-primary">AKSES TERBATAS · ADMIN</p>
                <h1 className="text-[32px] font-bold leading-tight text-brand-text">Selamat datang<br />kembali.</h1>
                <p className="text-sm text-brand-text-muted">Masuk untuk mengelola artikel, galeri, dan informasi Pura Ngesti Dharma.</p>
              </header>
              {loginError && <div id="login-error" role="alert" className="flex gap-3 rounded-lg border border-destructive p-4 text-sm text-destructive"><CircleAlert className="h-5 w-5 shrink-0" aria-hidden /><p>{loginError}</p></div>}
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="password" className="text-sm font-semibold text-brand-text">Kata sandi admin</Label>
                  <div className="relative">
                    <Input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Masukkan kata sandi" required aria-invalid={Boolean(loginError)} aria-describedby={loginError ? "login-error" : undefined} className="h-14 rounded-lg border-brand-border bg-white px-4 pr-14 text-base" />
                    <button type="button" onClick={() => setShowPassword((v) => !v)} aria-pressed={showPassword} aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} className="absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-md text-brand-primary transition-colors hover:bg-brand-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary">
                      {showPassword ? <EyeOff className="h-5 w-5" aria-hidden /> : <Eye className="h-5 w-5" aria-hidden />}
                    </button>
                  </div>
                </div>
                {captchaRequired && (
                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-brand-text">Verifikasi keamanan</p>
                    {captchaMisconfigured ? (
                      <div role="alert" className="rounded-lg border border-destructive bg-red-50 p-4 text-sm text-destructive">
                        <p className="font-semibold">Kesalahan Konfigurasi CAPTCHA</p>
                        <p>Verifikasi belum tersedia. Hubungi pengelola pura.</p>
                      </div>
                    ) : (
                      <Suspense fallback={<div className="h-[78px] animate-pulse rounded-lg bg-brand-soft" role="status" aria-label="Memuat reCAPTCHA" />}>
                        <ReCAPTCHAComponent ref={recaptchaRef} sitekey={siteKey} onChange={(token) => setRecaptchaToken(token)} />
                      </Suspense>
                    )}
                    <p className="text-xs text-brand-text-muted">Selesaikan verifikasi untuk melanjutkan.</p>
                  </div>
                )}
                <button type="submit" disabled={isLoading || !canSubmit} className="flex h-12 w-full items-center justify-center gap-3 rounded-full bg-brand-primary text-sm font-semibold text-white transition-colors hover:bg-brand-primary-hover disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2">
                  {isLoading ? 'Sedang masuk…' : 'Masuk ke admin'}
                  {!isLoading && <ArrowRight className="h-4 w-4" aria-hidden />}
                </button>
              </form>
              <div>
                <p className="text-xs text-brand-text-muted">Mengalami kendala akses?</p>
                <a href="mailto:sekretariat@ngestidharma.web.id" className="inline-flex min-h-11 items-center rounded-sm text-sm font-semibold text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary">Hubungi pengelola pura</a>
              </div>
            </div>
          </main>
          <footer className="mt-8 border-t border-brand-border pt-5 text-xs text-brand-text-muted lg:border-0">
            <p>© {new Date().getFullYear()} Pura Ngesti Dharma · Akses khusus pengelola</p>
            <p className="mt-1 lg:hidden">Sumberjo, Jambewangi · Banyuwangi</p>
          </footer>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState, useRef, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminStore } from '@/stores/admin-store';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/goey-toaster';
import { api } from '@/lib/api-client';
import type { ReCAPTCHA } from 'react-google-recaptcha';

// Keep the package out of the login chunk while showing the widget as soon as
// the server confirms it is required.
const ReCAPTCHAComponent = lazy(() => import('react-google-recaptcha'));

export function AdminLoginPage() {
  const [password, setPassword] = useState('');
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
    <div className="min-h-screen bg-brand-background lg:grid lg:grid-cols-2">
      {/* Identity panel */}
      <div className="hidden lg:flex flex-col justify-between bg-brand-deep p-12 text-brand-surface">
        <div className="flex items-center gap-3">
          <img
            src="https://ngesti-dharma.com/cdn-cgi/image/w=56,h=56,q=85,f=auto,fit=contain/https://ngesti-dharma.com/body/Icon-Site-Gold.png"
            alt=""
            className="h-10 w-10"
            width={40}
            height={40}
          />
          <p className="font-display text-xl font-semibold">Pura Ngesti Dharma</p>
        </div>
        <div>
          <p className="font-display text-3xl leading-snug">
            Menjaga tradisi,<br />merawat spiritualitas.
          </p>
          <p className="mt-4 text-sm text-brand-surface/70">
            Panel admin untuk mengelola artikel, galeri, buku digital, dan konten situs.
          </p>
        </div>
        <p className="text-xs text-brand-surface/50">Sumberjo, Banyuwangi, Jawa Timur</p>
      </div>

      {/* Form panel */}
      <div className="flex min-h-screen lg:min-h-0 items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex items-center justify-center gap-2.5 lg:hidden">
            <img
              src="https://ngesti-dharma.com/cdn-cgi/image/w=56,h=56,q=85,f=auto,fit=contain/https://ngesti-dharma.com/body/Icon-Site-Gold.png"
              alt=""
              className="h-8 w-8"
              width={32}
              height={32}
            />
            <p className="font-display text-lg font-semibold text-brand-text">Pura Ngesti Dharma</p>
          </div>
      <Card className="w-full">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-display">Masuk Admin</CardTitle>
          <CardDescription>
            {captchaRequired
              ? 'Selesaikan verifikasi untuk melanjutkan.'
              : 'Masukkan kata sandi admin.'}
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="password">Kata Sandi</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                required
              />
            </div>
            {captchaRequired ? (
              <div className="flex justify-center">
                {captchaMisconfigured ? (
                  <div className="text-center p-4 bg-red-50 border border-red-200 rounded text-red-700">
                    <p className="font-semibold">Kesalahan Konfigurasi CAPTCHA</p>
                    <p className="text-sm">Kunci situs tidak ditemukan. Periksa file .env.local.</p>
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
          </CardContent>
          <CardFooter>
            <Button
              type="submit"
              className="w-full"
              disabled={isLoading || !canSubmit}
            >
              {isLoading ? 'Sedang masuk…' : 'Masuk'}
            </Button>
          </CardFooter>
        </form>
      </Card>
        </div>
      </div>
    </div>
  );
}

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

// PERF-H3: react-google-recaptcha ships a ~70KB script. Keep it out of the
// login chunk's critical path — load it lazily and only mount once the user
// has signalled intent by focusing/editing the password field.
const ReCAPTCHAComponent = lazy(() => import('react-google-recaptcha'));

export function AdminLoginPage() {
  const [password, setPassword] = useState('');
  const [recaptchaToken, setRecaptchaToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  // Activated on password focus/edit (covers autofill) so reCAPTCHA loads only
  // after the user begins interacting with the form, not on page load.
  const [formActive, setFormActive] = useState(false);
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
    <div className="min-h-screen flex items-center justify-center bg-brand-background">
      <Card className="w-full max-w-sm">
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
                onFocus={() => setFormActive(true)}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setFormActive(true);
                }}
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
                ) : formActive ? (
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
                ) : null}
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
  );
}

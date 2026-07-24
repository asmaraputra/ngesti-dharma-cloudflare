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

/** Dense gold lotus lattice (A Ritual Soft left panel). */
const LOTUS_TILE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='88' height='88' viewBox='0 0 88 88' fill='none'%3E%3Cg stroke='%23B88A1F' stroke-width='1'%3E%3Cpath d='M44 22c-4 8-12 14-22 16 10 2 18 8 22 16 4-8 12-14 22-16-10-2-18-8-22-16z'/%3E%3Cpath d='M44 30c-2.5 5-7.5 8.5-14 10 6.5 1.5 11.5 5 14 10 2.5-5 7.5-8.5 14-10-6.5-1.5-11.5-5-14-10z' opacity='.55'/%3E%3Ccircle cx='44' cy='44' r='2.2' fill='%23B88A1F' stroke='none' opacity='.7'/%3E%3C/g%3E%3C/svg%3E\")";

/** Soft palm watermark (A right panel). */
const PALM_WATERMARK =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='280' height='320' viewBox='0 0 280 320' fill='none'%3E%3Cg stroke='%23B88A1F' stroke-width='1.2' opacity='.35'%3E%3Cpath d='M140 300C140 220 90 160 40 120'/%3E%3Cpath d='M140 300C140 210 170 140 220 90'/%3E%3Cpath d='M140 300C155 230 210 190 250 170'/%3E%3Cpath d='M140 300C125 225 80 185 40 175'/%3E%3Cpath d='M140 300C140 200 140 120 140 60'/%3E%3Cpath d='M140 300C175 240 230 230 260 230'/%3E%3C/g%3E%3C/svg%3E\")";

/**
 * Dense mandala/paisley corner (C gate card).
 * Drawn in bottom-left origin; rotate for other corners.
 */
function FiligreeCorner({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="104"
      height="104"
      viewBox="0 0 104 104"
      fill="none"
      aria-hidden
    >
      {/* Concentric corner arcs */}
      <path
        d="M6 98V52c0-28 18-46 46-46"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      <path
        d="M14 98V58c0-22 14-36 36-36"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.75"
      />
      <path
        d="M22 98V64c0-16 10-26 26-26"
        stroke="currentColor"
        strokeWidth="0.9"
        strokeLinecap="round"
        opacity="0.55"
      />
      {/* Floral curl top arm */}
      <path
        d="M52 12c10 2 18 8 24 16 4 5 6 11 6 18"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.85"
      />
      <path
        d="M58 18c8 3 14 9 18 16"
        stroke="currentColor"
        strokeWidth="0.85"
        strokeLinecap="round"
        opacity="0.55"
      />
      {/* Floral curl right arm */}
      <path
        d="M92 52c2 10-2 20-10 28-5 5-12 8-18 8"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.85"
      />
      {/* Spiral hubs */}
      <path
        d="M40 40c6-8 16-10 24-6 6 3 8 10 5 16-3 6-10 8-16 5-5-2.5-7.5-8-5-13 1.5-3.5 5-5 8-4"
        stroke="currentColor"
        strokeWidth="0.95"
        strokeLinecap="round"
        opacity="0.7"
      />
      <path
        d="M68 28c4 0 8 3 9 7 1 4-1 8-5 9-3.5 1-7-1-8-4.5"
        stroke="currentColor"
        strokeWidth="0.85"
        strokeLinecap="round"
        opacity="0.6"
      />
      <path
        d="M76 60c0-4 2.5-7.5 6.5-8.5 4-1 8 1.5 9 5.5"
        stroke="currentColor"
        strokeWidth="0.85"
        strokeLinecap="round"
        opacity="0.6"
      />
      {/* Lotus petal cluster near origin */}
      <path
        d="M28 72c-2 4-6 7-11 8 5 1 9 4 11 8 2-4 6-7 11-8-5-1-9-4-11-8z"
        stroke="currentColor"
        strokeWidth="0.9"
        opacity="0.65"
      />
      <path
        d="M48 52c-1.5 3-5 5.5-9 6.5 4 1 7.5 3.5 9 6.5 1.5-3 5-5.5 9-6.5-4-1-7.5-3.5-9-6.5z"
        stroke="currentColor"
        strokeWidth="0.85"
        opacity="0.5"
      />
      {/* Accent dots */}
      <circle cx="18" cy="90" r="1.4" fill="currentColor" opacity="0.85" />
      <circle cx="28" cy="80" r="1.1" fill="currentColor" opacity="0.7" />
      <circle cx="38" cy="70" r="0.9" fill="currentColor" opacity="0.55" />
      <circle cx="52" cy="20" r="1.2" fill="currentColor" opacity="0.75" />
      <circle cx="84" cy="52" r="1.2" fill="currentColor" opacity="0.75" />
      <circle cx="64" cy="40" r="1.5" fill="currentColor" opacity="0.55" />
    </svg>
  );
}

/** Vertical lotus column along the panel seam (A). */
function LotusSeam({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="28"
      height="100%"
      viewBox="0 0 28 640"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      aria-hidden
    >
      {Array.from({ length: 8 }, (_, i) => {
        const y = 40 + i * 76;
        return (
          <g key={i} transform={`translate(14 ${y})`} stroke="#B88A1F" fill="none">
            <path
              d="M0-18c-3 6-9 10-16 12 7 2 13 6 16 12 3-6 9-10 16-12-7-2-13-6-16-12z"
              strokeWidth="1.1"
              opacity="0.75"
            />
            <circle cy="0" r="1.8" fill="#B88A1F" stroke="none" opacity="0.85" />
          </g>
        );
      })}
    </svg>
  );
}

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
    <div className="min-h-svh bg-[#F5EFE3] lg:grid lg:grid-cols-2">
      {/* ── A: Ritual Soft identity panel ── */}
      <aside className="relative hidden min-h-svh overflow-hidden bg-[#14100D] text-[#FFF8EC] lg:flex lg:flex-col">
        {/* Warm gold vignette */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 90% 70% at 30% 40%, rgba(184,138,31,0.22) 0%, transparent 55%), radial-gradient(ellipse 70% 50% at 70% 90%, rgba(0,0,0,0.55) 0%, transparent 60%), radial-gradient(ellipse 50% 40% at 50% 0%, rgba(194,106,27,0.12) 0%, transparent 50%)',
          }}
          aria-hidden
        />
        {/* Dense lotus lattice */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.28]"
          style={{
            backgroundImage: LOTUS_TILE,
            backgroundSize: '88px 88px',
          }}
          aria-hidden
        />
        {/* Extra soft overlay so type stays readable */}
        <div
          className="pointer-events-none absolute inset-0 bg-[#14100D]/25"
          aria-hidden
        />
        {/* Vertical lotus seam on the right edge */}
        <div
          className="pointer-events-none absolute inset-y-0 right-0 flex w-10 items-stretch justify-center"
          aria-hidden
        >
          <div className="absolute inset-y-8 right-[18px] w-px bg-gradient-to-b from-transparent via-[#B88A1F]/70 to-transparent" />
          <LotusSeam className="relative h-full w-7 opacity-80" />
        </div>

        {/* Centered brand block (like reference A) */}
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-12 text-center">
          <img
            src={LOGO_SRC}
            alt=""
            className="mb-6 h-16 w-16 drop-shadow-[0_0_24px_rgba(184,138,31,0.35)]"
            width={64}
            height={64}
          />
          <p className="font-display text-[2.35rem] font-semibold leading-none tracking-[0.06em] text-[#F3E2B0] xl:text-5xl">
            Pura Ngesti Dharma
          </p>
          <p className="mt-3 font-display text-sm font-medium uppercase tracking-[0.42em] text-[#B88A1F]/95">
            Admin
          </p>
          <p className="mt-8 max-w-xs font-display text-lg leading-relaxed text-[#FFF8EC]/75 xl:text-xl">
            Menjaga tradisi, merawat spiritualitas.
          </p>
          <div
            className="mt-8 h-px w-16 bg-gradient-to-r from-transparent via-[#B88A1F] to-transparent"
            aria-hidden
          />
        </div>

        <p className="relative z-10 pb-10 text-center text-[11px] tracking-[0.18em] text-[#FFF8EC]/40">
          Sumberjo · Banyuwangi · Jawa Timur
        </p>
      </aside>

      {/* ── Right: cream field + C gate card ── */}
      <div className="relative flex min-h-svh items-center justify-center overflow-hidden px-4 py-12 sm:px-8 lg:min-h-0">
        {/* Soft ivory base + palm watermarks */}
        <div
          className="pointer-events-none absolute inset-0 bg-[#F5EFE3]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -right-8 top-6 h-[340px] w-[280px] opacity-[0.14]"
          style={{ backgroundImage: PALM_WATERMARK, backgroundRepeat: 'no-repeat' }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -left-10 bottom-4 h-[300px] w-[260px] rotate-180 opacity-[0.1]"
          style={{ backgroundImage: PALM_WATERMARK, backgroundRepeat: 'no-repeat' }}
          aria-hidden
        />
        {/* Warm ambient glow behind the card (C) */}
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(184,138,31,0.16) 0%, rgba(245,239,227,0) 68%)',
          }}
          aria-hidden
        />

        <div className="relative w-full max-w-[28rem]">
          {/* C gate card: parchment, mandala corners, brand header, gold fields */}
          <div
            className="relative overflow-hidden rounded-2xl px-8 pb-8 pt-10 sm:px-11 sm:pb-9 sm:pt-12"
            style={{
              background:
                'radial-gradient(ellipse 120% 80% at 50% 0%, #FFFDF8 0%, #FBF6EB 45%, #F7F0E2 100%)',
              border: '1px solid rgba(184,138,31,0.42)',
              boxShadow:
                '0 0 0 1px rgba(255,253,246,0.95) inset, 0 1px 0 rgba(184,138,31,0.2) inset, 0 0 0 8px rgba(184,138,31,0.05), 0 28px 70px -18px rgba(31,23,18,0.32), 0 0 100px -12px rgba(184,138,31,0.45)',
            }}
          >
            {/* Soft parchment grain */}
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.035] mix-blend-multiply"
              style={{
                backgroundImage:
                  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
              }}
              aria-hidden
            />

            {/* Inner gold frame */}
            <div
              className="pointer-events-none absolute inset-3 rounded-xl border border-[#B88A1F]/25 sm:inset-3.5"
              aria-hidden
            />
            <div
              className="pointer-events-none absolute inset-[14px] rounded-lg border border-[#B88A1F]/12 sm:inset-4"
              aria-hidden
            />

            {/* Mandala corners (C): SVG drawn bottom-left, flip into each corner */}
            <FiligreeCorner className="pointer-events-none absolute bottom-0 left-0 text-[#B88A1F] opacity-90" />
            <FiligreeCorner className="pointer-events-none absolute left-0 top-0 origin-top-left -scale-y-100 text-[#B88A1F] opacity-90" />
            <FiligreeCorner className="pointer-events-none absolute bottom-0 right-0 origin-bottom-right -scale-x-100 text-[#B88A1F] opacity-90" />
            <FiligreeCorner className="pointer-events-none absolute right-0 top-0 origin-top-right -scale-x-100 -scale-y-100 text-[#B88A1F] opacity-90" />

            {/* Brand header (like C: logo + name + ADMIN ACCESS) */}
            <header className="relative mb-8 text-center sm:mb-9">
              <div className="mb-3 flex items-center justify-center gap-2.5">
                <img
                  src={LOGO_SRC}
                  alt=""
                  className="h-9 w-9 sm:h-10 sm:w-10"
                  width={40}
                  height={40}
                />
                <p className="font-display text-[1.65rem] font-semibold leading-none tracking-wide text-[#9B7317] sm:text-[1.85rem]">
                  Pura Ngesti Dharma
                </p>
              </div>
              <div className="flex items-center justify-center gap-2.5">
                <span
                  className="h-px w-6 bg-gradient-to-r from-transparent to-[#B88A1F]/70"
                  aria-hidden
                />
                <p className="font-display text-[10px] font-medium uppercase tracking-[0.38em] text-[#B88A1F]">
                  Admin
                </p>
                <span className="text-[8px] text-[#B88A1F]/80" aria-hidden>
                  ◆
                </span>
                <p className="font-display text-[10px] font-medium uppercase tracking-[0.38em] text-[#B88A1F]">
                  Access
                </p>
                <span
                  className="h-px w-6 bg-gradient-to-l from-transparent to-[#B88A1F]/70"
                  aria-hidden
                />
              </div>
              <h1 className="sr-only">Masuk Admin</h1>
              <p className="mt-4 text-sm text-[#65574B]">
                {captchaRequired
                  ? 'Selesaikan verifikasi untuk melanjutkan.'
                  : 'Masukkan kata sandi admin.'}
              </p>
            </header>

            <form onSubmit={handleSubmit} className="relative space-y-5">
              <div className="space-y-2">
                <Label
                  htmlFor="password"
                  className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#7A6A5A]"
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
                    className="h-[3.15rem] rounded-lg border-[1.5px] border-[#C9A24A]/70 bg-[#FFFEF9] px-3.5 pr-12 text-[15px] text-[#231C15] shadow-[inset_0_1px_2px_rgba(35,28,21,0.04)] placeholder:text-[#65574B]/50 focus-visible:border-[#B88A1F] focus-visible:ring-2 focus-visible:ring-[#B88A1F]/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-[#B88A1F] transition-colors hover:bg-[#B88A1F]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B88A1F]/40"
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
                className="flex h-[3.15rem] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#E0BE62] via-[#C9A24A] to-[#B88A1F] text-[13px] font-semibold uppercase tracking-[0.2em] text-[#1A140F] shadow-[0_10px_28px_-8px_rgba(184,138,31,0.7),inset_0_1px_0_rgba(255,255,255,0.35)] transition-[filter,transform,box-shadow] hover:brightness-[1.04] hover:shadow-[0_12px_32px_-8px_rgba(184,138,31,0.8)] active:scale-[0.985] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B88A1F]/55 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF6EB]"
              >
                {isLoading ? 'Sedang masuk…' : 'Masuk'}
                {!isLoading ? (
                  <span className="text-base leading-none opacity-80" aria-hidden>
                    ›
                  </span>
                ) : null}
              </button>
            </form>

            <p className="relative mt-7 text-center text-[10px] tracking-[0.14em] text-[#9A8B7A]/90">
              Sumberjo · Banyuwangi · Jawa Timur
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

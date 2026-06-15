import { Outlet, useLocation } from "react-router-dom";
import { Toaster } from '@/components/ui/sonner';
import { FloatingScrollToTop } from '@/components/FloatingScrollToTop';
import { OfflineBanner } from '@/components/OfflineBanner';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';

export function RootLayout() {
  const { pathname } = useLocation();
  // Admin ships its own sidebar layout; the book reader is an immersive
  // full-screen view. Neither should carry the public chrome.
  const isImmersive =
    pathname.startsWith('/admin') ||
    (pathname.startsWith('/buku/') && pathname !== '/buku/offline');

  return (
    <div className="min-h-screen flex flex-col bg-brand-background text-brand-text font-sans">
      <OfflineBanner />
      {!isImmersive && (
        <>
          <a href="#main-content" className="skip-to-content">
            Lompat ke konten utama
          </a>
          <SiteHeader />
        </>
      )}
      <main id="main-content" className="flex-grow">
        <Outlet />
      </main>
      {!isImmersive && <SiteFooter />}
      <FloatingScrollToTop />
      <Toaster richColors />
    </div>
  );
}

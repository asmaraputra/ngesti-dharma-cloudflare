import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Toaster } from '@/components/ui/goey-toaster';
import { FloatingScrollToTop } from '@/components/FloatingScrollToTop';
import { OfflineBanner } from '@/components/OfflineBanner';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';

export function RootLayout() {
  const { pathname } = useLocation();
  // Admin ships its own sidebar layout; the book reader is an immersive
  // full-screen view. Neither should carry the public chrome.
  const hasOwnMain = pathname.startsWith('/admin');
  const isImmersive =
    hasOwnMain ||
    (pathname.startsWith('/buku/') && pathname !== '/buku/offline');

  // #hero-lcp is a fixed full-viewport paint in index.html for homepage LCP.
  // HomeHeroSection removes it on mount; non-home routes must drop it too or
  // it sits on top of admin/login and other pages (z-index:0 fixed).
  useEffect(() => {
    if (pathname !== "/") {
      document.getElementById("hero-lcp")?.remove();
    }
  }, [pathname]);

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
      {hasOwnMain ? (
        <div className="flex-grow">
          <Outlet />
        </div>
      ) : (
        <main id="main-content" className="flex-grow">
          <Outlet />
        </main>
      )}
      {!isImmersive && <SiteFooter />}
      {!isImmersive && <FloatingScrollToTop />}
      <Toaster />
    </div>
  );
}

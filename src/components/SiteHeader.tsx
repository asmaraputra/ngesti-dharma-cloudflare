import { useState, useEffect, memo, useRef } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Container } from '@/components/Container';
import { ArrowUpRight, Menu } from 'lucide-react';
import { GOOGLE_MAPS_URL } from '@/components/home/constants';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';

// Route through the worker-backed apex domain so Cloudflare Image Transformations
// can serve a properly-sized WebP/AVIF variant instead of the 128×128 PNG.
const SITE_ICON_1X = 'https://ngestidharma.web.id/cdn-cgi/image/w=28,h=28,q=85,f=auto,fit=contain/https://ngestidharma.web.id/body/Icon-Site-Gold.png';
const SITE_ICON = 'https://ngestidharma.web.id/cdn-cgi/image/w=56,h=56,q=85,f=auto,fit=contain/https://ngestidharma.web.id/body/Icon-Site-Gold.png';
const SITE_ICON_SRCSET = `${SITE_ICON_1X} 1x, ${SITE_ICON} 2x`;
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
const navLinks = [
  { href: '/', label: 'Home' },
  { href: '/blog', label: 'Blog' },
  { href: '/gallery', label: 'Gallery' },
  { href: '/buku', label: 'Buku' },
  { href: '/about', label: 'About' },
];
function SiteHeader() {
  const { pathname } = useLocation();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [isMobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const lastScrollYRef = useRef(0);
  const rafRef = useRef(0);

  useEffect(() => {
    const updateFromScroll = () => {
      const currentY = window.scrollY;
      setIsScrolled(currentY > 10);

      if (isMobileMenuOpen || headerRef.current?.contains(document.activeElement)) {
        lastScrollYRef.current = currentY;
        setIsVisible(true);
        return;
      }

      const lastY = lastScrollYRef.current;
      const delta = currentY - lastY;
      // Ignore micro-jitter; require a clear direction change.
      if (Math.abs(delta) >= 4) {
        if (currentY < 64) {
          setIsVisible(true);
        } else if (delta > 0) {
          setIsVisible(false);
        } else {
          setIsVisible(true);
        }
        lastScrollYRef.current = currentY;
      }
    };

    const handleScroll = () => {
      if (rafRef.current) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = 0;
        updateFromScroll();
      });
    };

    lastScrollYRef.current = window.scrollY;
    updateFromScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, [isMobileMenuOpen]);

  // Reset chrome when navigating so the header never stays hidden on a new page.
  useEffect(() => {
    setIsVisible(true);
    setIsScrolled(window.scrollY > 10);
    lastScrollYRef.current = window.scrollY;
  }, [pathname]);

  const activeLinkClass = 'bg-white/15 text-white';
  const inactiveLinkClass = 'text-brand-inverse-muted hover:text-white hover:bg-white/10';
  return (
    <header
      ref={headerRef}
      onFocusCapture={() => setIsVisible(true)}
      className={cn(
        'site-header sticky top-0 z-50 w-full',
        !isVisible && 'site-header--hidden',
        'border-b-4 border-brand-highlight bg-brand-primary text-white lg:border-b-[5px]',
        isScrolled && 'shadow-soft',
      )}
      data-visible={isVisible ? 'true' : 'false'}
    >
      <Container>
        <div className="flex h-20 items-center justify-between gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <Link
            to="/"
            className="flex min-w-0 items-center gap-2 text-base font-bold font-display text-white sm:text-xl xl:text-2xl lg:justify-self-start"
            aria-label="Pura Ngesti Dharma - Kembali ke Beranda"
          >
            <img src={SITE_ICON} srcSet={SITE_ICON_SRCSET} alt="" width="28" height="28" className="h-7 w-7" aria-hidden="true" />
            <span>Pura Ngesti Dharma</span>
          </Link>
          <div className="hidden items-center justify-self-center lg:flex">
            <nav
              aria-label="Navigasi utama"
              className="flex items-center gap-1 px-2 py-1"
            >
              {navLinks.map((link) => (
                <NavLink
                  key={link.href}
                  to={link.href}
                  end={link.href === '/'}
                  className={({ isActive }) =>
                    cn(
                      'nav-link rounded-full px-3 py-2 text-sm font-semibold leading-none',
                      isActive ? activeLinkClass : inactiveLinkClass
                    )
                  }
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <Button asChild variant="outline" className="hidden justify-self-end border-white bg-white text-brand-primary hover:bg-brand-tint lg:inline-flex">
            <a href={GOOGLE_MAPS_URL} target="_blank" rel="noopener noreferrer">
              Kunjungi Pura <ArrowUpRight aria-hidden="true" />
            </a>
          </Button>
          <div className="lg:hidden">
            <Sheet open={isMobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  className="text-white hover:bg-white/10 hover:text-white"
                  variant="ghost"
                  size="icon"
                  aria-label="Buka menu navigasi"
                  aria-expanded={isMobileMenuOpen}
                  aria-controls={isMobileMenuOpen ? 'mobile-nav' : undefined}
                >
                  <Menu className="h-6 w-6" />
                  <span className="sr-only">Menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent id="mobile-nav" side="right" className="w-[300px] overflow-y-auto sm:w-[400px] border-l border-brand-border bg-brand-background">
                <VisuallyHidden>
                  <SheetTitle>Menu Navigasi</SheetTitle>
                </VisuallyHidden>
                <VisuallyHidden>
                  <SheetDescription>Tautan navigasi utama situs Pura Ngesti Dharma</SheetDescription>
                </VisuallyHidden>
                <div className="p-4 flex min-h-full flex-col">
                  <div className="flex justify-between items-center mb-8">
                    <Link to="/" className="flex items-center gap-2 text-base sm:text-xl font-semibold font-display text-brand-text" onClick={() => setMobileMenuOpen(false)}>
                      <img src={SITE_ICON} srcSet={SITE_ICON_SRCSET} alt="" width="24" height="24" className="h-6 w-6" aria-hidden="true" />
                      <span>Pura Ngesti Dharma</span>
                    </Link>
                  </div>
                  <nav aria-label="Navigasi seluler" className="flex flex-col space-y-3">
                    {navLinks.map((link) => (
                      <NavLink
                        key={link.href}
                        to={link.href}
                        end={link.href === '/'}
                        onClick={() => setMobileMenuOpen(false)}
                        className={({ isActive }) =>
                          cn(
                            'nav-link rounded-lg px-4 py-3 text-xl font-medium',
                            isActive
                              ? 'bg-brand-tint text-brand-primary font-semibold'
                              : 'text-brand-text-muted hover:bg-brand-surface hover:text-brand-text'
                          )
                        }
                      >
                        {link.label}
                      </NavLink>
                    ))}
                  </nav>
                  <Button asChild className="mt-6 w-full">
                    <a href={GOOGLE_MAPS_URL} target="_blank" rel="noopener noreferrer" onClick={() => setMobileMenuOpen(false)}>
                      Kunjungi Pura <ArrowUpRight aria-hidden="true" />
                    </a>
                  </Button>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </Container>
    </header>
  );
}

export default memo(SiteHeader);

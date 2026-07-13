import { useState, useEffect, memo, useRef } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Container } from '@/components/Container';
import { Menu } from 'lucide-react';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';

// Route through the worker-backed apex domain so Cloudflare Image Transformations
// can serve a properly-sized WebP/AVIF variant instead of the 128×128 PNG.
const SITE_ICON = 'https://ngesti-dharma.com/cdn-cgi/image/w=56,h=56,q=85,f=auto,fit=contain/https://ngesti-dharma.com/body/Icon-Site-Gold.png';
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
  const isHome = pathname === '/';
  const [isScrolled, setIsScrolled] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [isMobileMenuOpen, setMobileMenuOpen] = useState(false);
  const lastScrollYRef = useRef(0);
  const rafRef = useRef(0);

  useEffect(() => {
    const updateFromScroll = () => {
      const currentY = window.scrollY;
      setIsScrolled(currentY > 10);

      if (isMobileMenuOpen) {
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

  const isHeroOverlay = isHome && !isScrolled;
  const activeLinkClass = isHeroOverlay
    ? 'bg-white/15 text-white shadow-inset-soft'
    : 'bg-brand-accent/15 text-brand-text shadow-inset-soft';
  const inactiveLinkClass = isHeroOverlay
    ? 'text-white/80 hover:text-white hover:bg-white/10'
    : 'text-brand-text-muted hover:text-brand-text hover:bg-brand-surface';
  return (
    <header
      className={cn(
        'site-header sticky top-0 z-50 w-full',
        !isVisible && 'site-header--hidden',
        isHeroOverlay
          ? 'border-b-0 bg-transparent shadow-none backdrop-blur-none'
          : cn(
              'border-b',
              isScrolled
                ? 'bg-brand-background/84 backdrop-blur-lg shadow-soft border-black/5'
                : 'border-transparent bg-brand-background/35 backdrop-blur-sm',
            ),
      )}
      data-visible={isVisible ? 'true' : 'false'}
    >
      <Container>
        <div className="flex items-center justify-between h-20">
          <Link
            to="/"
            className={cn(
              'flex items-center gap-2 text-2xl font-bold font-display',
              isHeroOverlay ? 'text-white' : 'text-brand-text',
            )}
            aria-label="Pura Ngesti Dharma - Kembali ke Beranda"
          >
            <img src={SITE_ICON} alt="" width="28" height="28" className="h-7 w-7" aria-hidden="true" />
            <span>Pura Ngesti Dharma</span>
          </Link>
          <div className="hidden md:flex items-center">
            <nav
              aria-label="Main navigation"
              className={cn(
                'flex items-center gap-1 rounded-full px-2 py-1 shadow-inset-soft',
                isHeroOverlay
                  ? 'border border-white/25 bg-black/20 backdrop-blur-sm'
                  : 'border border-black/10 bg-brand-surface/70',
              )}
            >
              {navLinks.map((link) => (
                <NavLink
                  key={link.href}
                  to={link.href}
                  end={link.href === '/'}
                  className={({ isActive }) =>
                    cn(
                      'nav-link rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] leading-none transition-[background-color,color,box-shadow] duration-300',
                      isActive ? activeLinkClass : inactiveLinkClass
                    )
                  }
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="md:hidden">
            <Sheet open={isMobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Toggle navigation menu"
                  aria-expanded={isMobileMenuOpen}
                  aria-controls="mobile-nav"
                >
                  <Menu className={cn('h-6 w-6', isHeroOverlay ? 'text-white' : 'text-brand-text')} />
                  <span className="sr-only">Menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent id="mobile-nav" side="right" className="w-[300px] sm:w-[400px] border-l border-black/10 bg-brand-background">
                <VisuallyHidden>
                  <SheetTitle>Navigation Menu</SheetTitle>
                </VisuallyHidden>
                <VisuallyHidden>
                  <SheetDescription>Main navigation links for Pura Ngesti Dharma website</SheetDescription>
                </VisuallyHidden>
                <div className="p-4 flex flex-col h-full">
                  <div className="flex justify-between items-center mb-8">
                    <Link to="/" className="flex items-center gap-2 text-xl font-bold font-display text-brand-text" onClick={() => setMobileMenuOpen(false)}>
                      <img src={SITE_ICON} alt="" width="24" height="24" className="h-6 w-6" aria-hidden="true" />
                      <span>Pura Ngesti Dharma</span>
                    </Link>
                  </div>
                  <nav aria-label="Mobile navigation" className="flex flex-col space-y-3">
                    {navLinks.map((link) => (
                      <NavLink
                        key={link.href}
                        to={link.href}
                        end={link.href === '/'}
                        onClick={() => setMobileMenuOpen(false)}
                        className={({ isActive }) =>
                          cn(
                              'nav-link rounded-2xl px-4 py-3 text-xl font-medium transition-colors duration-300',
                            isActive
                              ? 'bg-brand-accent/15 text-brand-text font-semibold'
                              : 'text-brand-text-muted hover:bg-brand-surface hover:text-brand-text'
                          )
                        }
                      >
                        {link.label}
                      </NavLink>
                    ))}
                  </nav>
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

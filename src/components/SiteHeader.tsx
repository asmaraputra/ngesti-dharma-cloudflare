import { useState, useEffect, memo } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Menu, Landmark } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
const navLinks = [
  { href: '/', label: 'Home' },
  { href: '/blog', label: 'Blog' },
  { href: '/gallery', label: 'Gallery' },
  { href: '/about', label: 'About' },
];
function SiteHeader() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setMobileMenuOpen] = useState(false);
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);
  const activeLinkClass = "text-brand-accent";
  const inactiveLinkClass = "hover:text-brand-accent transition-colors duration-300";
  return (
    <motion.header
      className={cn(
        'sticky top-0 z-50 w-full transition-all duration-300',
        isScrolled ? 'bg-brand-background/80 backdrop-blur-lg shadow-md' : 'bg-transparent'
      )}
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          <Link to="/" className="flex items-center gap-2 text-2xl font-bold font-display text-brand-text" aria-label="Pura Ngesti Dharma - Kembali ke Beranda">
            <img 
              src="/body/logo-ngesti-dharma-putih.ico" 
              alt="Logo Pura Ngesti Dharma" 
              className="h-10 w-auto"
            />
            <span>Pura Ngesti Dharma</span>
          </Link>
          <div className="hidden md:flex items-center space-x-8">
            <nav aria-label="Main navigation" className="flex items-center space-x-8">
              {navLinks.map((link) => (
                <NavLink
                  key={link.href}
                  to={link.href}
                  end={link.href === '/'}
                  className={({ isActive }) =>
                    cn('text-lg font-medium', isActive ? activeLinkClass : inactiveLinkClass)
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
                >
                  <Menu className="h-6 w-6" />
                  <span className="sr-only">Menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[300px] sm:w-[400px] bg-brand-background">
                <div className="p-4 flex flex-col h-full">
                  <div className="flex justify-between items-center mb-8">
                     <Link to="/" className="flex items-center gap-2 text-xl font-bold font-display text-brand-text" onClick={() => setMobileMenuOpen(false)}>
                        <img 
                          src="/body/logo-ngesti-dharma-putih.ico" 
                          alt="Logo Pura Ngesti Dharma" 
                          className="h-8 w-auto"
                        />
                        <span>Pura Ngesti Dharma</span>
                      </Link>
                  </div>
                  <nav aria-label="Mobile navigation" className="flex flex-col space-y-6">
                    {navLinks.map((link) => (
                      <NavLink
                        key={link.href}
                        to={link.href}
                        end={link.href === '/'}
                        onClick={() => setMobileMenuOpen(false)}
                        className={({ isActive }) =>
                          cn('text-2xl font-medium', isActive ? activeLinkClass : inactiveLinkClass)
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
      </div>
    </motion.header>
  );
}

export default memo(SiteHeader);
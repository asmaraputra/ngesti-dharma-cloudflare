import { useState, useEffect, memo } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Menu, Landmark, User } from 'lucide-react';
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
          <Link to="/" className="flex items-center gap-2 text-2xl font-bold font-display text-brand-text">
            <Landmark className="h-7 w-7 text-brand-accent" />
            <span>Pura Ngesti Dharma</span>
          </Link>
          <div className="hidden md:flex items-center space-x-8">
            <nav className="flex items-center space-x-8">
              {navLinks.map((link) => (
                <NavLink
                  key={link.href}
                  to={link.href}
                  className={({ isActive }) =>
                    cn('text-lg font-medium', isActive ? activeLinkClass : inactiveLinkClass)
                  }
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
            <Button asChild variant="outline" className="border-brand-accent text-brand-accent hover:bg-brand-accent hover:text-brand-text transition-colors">
              <Link to="/admin/login">
                <User className="mr-2 h-4 w-4" />
                Admin Login
              </Link>
            </Button>
          </div>
          <div className="md:hidden">
            <Sheet open={isMobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon">
                  <Menu className="h-6 w-6" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[300px] sm:w-[400px] bg-brand-background">
                <div className="p-4 flex flex-col h-full">
                  <div className="flex justify-between items-center mb-8">
                     <Link to="/" className="flex items-center gap-2 text-xl font-bold font-display text-brand-text" onClick={() => setMobileMenuOpen(false)}>
                        <Landmark className="h-6 w-6 text-brand-accent" />
                        <span>Pura Ngesti Dharma</span>
                      </Link>
                  </div>
                  <nav className="flex flex-col space-y-6">
                    {navLinks.map((link) => (
                      <NavLink
                        key={link.href}
                        to={link.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={({ isActive }) =>
                          cn('text-2xl font-medium', isActive ? activeLinkClass : inactiveLinkClass)
                        }
                      >
                        {link.label}
                      </NavLink>
                    ))}
                  </nav>
                  <div className="mt-auto pt-6">
                    <Button asChild className="w-full bg-brand-accent text-brand-text hover:bg-yellow-600" onClick={() => setMobileMenuOpen(false)}>
                      <Link to="/admin/login">
                        <User className="mr-2 h-5 w-5" />
                        Admin Login
                      </Link>
                    </Button>
                  </div>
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
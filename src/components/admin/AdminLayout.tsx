import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Image,
  Library,
  BarChart3,
  Bug,
  HardDrive,
  LogOut,
  Menu,
  CircleUserRound,
  ArrowUpRight,
} from 'lucide-react';
import { useAdminStore } from '@/stores/admin-store';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

const navItems = [
  { to: '/admin/dashboard', label: 'Dasbor', icon: LayoutDashboard },
  { to: '/admin/gallery', label: 'Galeri', icon: Image },
  { to: '/admin/books', label: 'Buku Digital', icon: Library },
  { to: '/admin/analytics', label: 'Analitik', icon: BarChart3 },
  { to: '/admin/errors', label: 'Log Kesalahan', icon: Bug },
  { to: '/admin/storage', label: 'Penyimpanan', icon: HardDrive },
];

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Navigasi admin" className="flex flex-col gap-2 px-4">
      {navItems.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex min-h-12 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary',
              isActive
                ? 'bg-brand-tint text-brand-primary font-semibold'
                : 'text-brand-text-muted hover:bg-brand-surface-muted hover:text-brand-text'
            )
          }
        >
          <Icon className="h-4 w-4 shrink-0" aria-hidden />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

function SidebarFooter({ onLogout }: { onLogout: () => void }) {
  return (
    <div className="mt-auto space-y-2 px-4 py-5">
      <div className="mb-3 rounded-lg bg-brand-soft p-3"><p className="text-sm font-semibold text-brand-text">Pengelola pura</p><p className="mt-1 text-xs text-brand-text-muted">Akses administrator</p></div>
      <Button variant="ghost" size="sm" asChild className="w-full justify-start min-h-touch">
        <Link to="/">
          <ArrowUpRight className="mr-2 h-4 w-4" aria-hidden />
          Lihat website
        </Link>
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={onLogout}
        className="w-full justify-start min-h-touch text-brand-text-muted hover:text-brand-text"
      >
        <LogOut className="mr-2 h-4 w-4" aria-hidden />
        Keluar
      </Button>
    </div>
  );
}

function AdminAccountMenu({ onLogout }: { onLogout: () => void }) {
  const detailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const details = detailsRef.current;
      if (!details?.open) return;
      const target = event.target as Node | null;
      if (target && details.contains(target)) return;
      details.open = false;
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  const closeMenu = () => {
    if (detailsRef.current) detailsRef.current.open = false;
  };

  return (
    <details
      ref={detailsRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && event.currentTarget.contains(event.target as Node)) {
          event.currentTarget.open = false;
          event.currentTarget.querySelector('summary')?.focus();
        }
      }}
    >
      <summary
        aria-label="Menu akun pengelola"
        className="flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center gap-2 rounded-full px-2 text-brand-primary transition-colors hover:bg-brand-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary [&::-webkit-details-marker]:hidden"
      >
        <CircleUserRound className="h-6 w-6 shrink-0" aria-hidden />
        <span className="hidden text-sm font-medium text-brand-text lg:inline">Pengelola pura</span>
      </summary>
      <div className="absolute right-0 z-50 mt-2 w-56 rounded-lg border border-brand-border bg-white p-2 shadow-soft">
        <div className="mb-1 border-b border-brand-border px-3 py-2">
          <p className="text-sm font-semibold text-brand-text">Pengelola pura</p>
          <p className="text-xs text-brand-text-muted">Akses administrator</p>
        </div>
        <Button variant="ghost" size="sm" asChild className="w-full justify-start min-h-touch">
          <Link to="/" onClick={closeMenu}>
            <ArrowUpRight className="mr-2 h-4 w-4" aria-hidden />
            Lihat website
          </Link>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            closeMenu();
            onLogout();
          }}
          className="w-full justify-start min-h-touch text-brand-text-muted hover:text-brand-text"
        >
          <LogOut className="mr-2 h-4 w-4" aria-hidden />
          Keluar
        </Button>
      </div>
    </details>
  );
}

export function AdminLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const pageTitle = navItems.find((item) => pathname === item.to)?.label ?? (pathname.includes('article') ? 'Editor Artikel' : 'Dasbor');
  const logout = useAdminStore((state) => state.logout);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  return (
    <div className={cn("min-h-svh lg:flex", ["/admin/gallery", "/admin/errors", "/admin/storage"].includes(pathname) ? "bg-brand-soft" : "bg-brand-background")}>
      <a href="#admin-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3 focus:text-brand-primary">Lompat ke konten utama</a>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:w-56 lg:shrink-0 lg:flex-col lg:border-r bg-brand-surface lg:sticky lg:top-0 lg:h-svh lg:overflow-y-auto">
        <div className="px-7 pb-5 pt-8">
          <p className="text-lg font-bold text-brand-primary">Ngesti Dharma</p>
          <p className="mt-1 text-[11px] font-semibold tracking-wider text-brand-text-muted">PANEL ADMIN</p>
        </div>
        <div className="py-3">
          <NavItems />
        </div>
        <SidebarFooter onLogout={handleLogout} />
      </aside>

      {/* Mobile top bar + drawer */}
      <div className="sticky top-0 z-40 flex min-h-[80px] items-center gap-3 border-b border-brand-border bg-brand-surface px-5 lg:hidden">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Buka menu admin" className="min-h-touch min-w-touch">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[min(340px,calc(100vw-40px))] overflow-y-auto p-0 flex flex-col bg-brand-surface">
            <SheetTitle className="sr-only">Menu Admin</SheetTitle>
            <SheetDescription className="sr-only">Navigasi panel admin</SheetDescription>
            <div className="border-b border-brand-border px-7 pb-5 pt-8">
              <p className="text-lg font-bold text-brand-primary">Ngesti Dharma</p>
              <p className="mt-1 text-[11px] font-semibold tracking-wider text-brand-text-muted">PANEL ADMIN</p>
            </div>
            <div className="py-3">
              <NavItems onNavigate={() => setMobileOpen(false)} />
            </div>
            <SidebarFooter
              onLogout={() => {
                setMobileOpen(false);
                handleLogout();
              }}
            />
          </SheetContent>
        </Sheet>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-brand-primary">Ngesti Dharma</p>
          <p className="text-[11px] text-brand-text-muted">Panel admin</p>
        </div>
        <AdminAccountMenu onLogout={handleLogout} />
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1">
        <header className="hidden h-[72px] items-center justify-between gap-4 border-b border-brand-border bg-white px-8 lg:flex">
          <p className="text-sm text-brand-text-muted">Panel admin <span className="mx-2" aria-hidden>/</span> <span className="text-brand-text">{pageTitle}</span></p>
          <AdminAccountMenu onLogout={handleLogout} />
        </header>
        <main id="admin-content" tabIndex={-1}><Outlet /></main>
      </div>
    </div>
  );
}

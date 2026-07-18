import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Image,
  Library,
  BarChart3,
  Bug,
  HardDrive,
  Home,
  LogOut,
  Menu,
} from 'lucide-react';
import { useAdminStore } from '@/stores/admin-store';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

const SITE_ICON =
  'https://ngesti-dharma.com/cdn-cgi/image/w=56,h=56,q=85,f=auto,fit=contain/https://ngesti-dharma.com/body/Icon-Site-Gold.png';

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
    <nav className="flex flex-col gap-1 px-3">
      {navItems.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-md px-3 py-2.5 min-h-touch text-sm font-medium transition-colors',
              isActive
                ? 'bg-brand-accent/15 text-brand-text font-semibold'
                : 'text-brand-text-muted hover:bg-brand-surface-muted hover:text-brand-text'
            )
          }
        >
          <Icon className="h-4 w-4 shrink-0" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

function SidebarFooter({ onLogout }: { onLogout: () => void }) {
  return (
    <div className="mt-auto border-t px-3 py-3 space-y-1">
      <Button variant="ghost" size="sm" asChild className="w-full justify-start min-h-touch lg:min-h-0">
        <Link to="/">
          <Home className="mr-2 h-4 w-4" />
          Beranda
        </Link>
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={onLogout}
        className="w-full justify-start min-h-touch lg:min-h-0 text-brand-text-muted hover:text-brand-text"
      >
        <LogOut className="mr-2 h-4 w-4" />
        Keluar
      </Button>
    </div>
  );
}

export function AdminLayout() {
  const navigate = useNavigate();
  const logout = useAdminStore((state) => state.logout);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  return (
    <div className="min-h-svh bg-brand-background lg:flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:border-r bg-brand-surface lg:sticky lg:top-0 lg:h-screen">
        <div className="flex items-center gap-2.5 px-4 py-4 border-b">
          <img src={SITE_ICON} alt="" className="h-8 w-8" width={32} height={32} />
          <div className="min-w-0">
            <p className="font-display font-semibold text-brand-text leading-tight truncate">
              Pura Ngesti Dharma
            </p>
            <p className="text-xs text-brand-text-muted">Panel Admin</p>
          </div>
        </div>
        <div className="py-3">
          <NavItems />
        </div>
        <SidebarFooter onLogout={handleLogout} />
      </aside>

      {/* Mobile top bar + drawer */}
      <div className="lg:hidden sticky top-0 z-40 flex items-center gap-2 border-b bg-brand-surface px-3 py-2.5">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Buka menu admin" className="min-h-touch min-w-touch">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0 flex flex-col bg-brand-surface">
            <SheetTitle className="sr-only">Menu Admin</SheetTitle>
            <SheetDescription className="sr-only">Navigasi panel admin</SheetDescription>
            <div className="flex items-center gap-2.5 px-4 py-4 border-b">
              <img src={SITE_ICON} alt="" className="h-8 w-8" width={32} height={32} />
              <div className="min-w-0">
                <p className="font-display font-semibold text-brand-text leading-tight truncate">
                  Pura Ngesti Dharma
                </p>
                <p className="text-xs text-brand-text-muted">Panel Admin</p>
              </div>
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
        <div className="flex items-center gap-2 min-w-0">
          <img src={SITE_ICON} alt="" className="h-6 w-6" width={24} height={24} />
          <p className="font-display font-semibold text-brand-text truncate">Admin</p>
        </div>
      </div>

      {/* Content */}
      <main className="flex-1 min-w-0">
        <Outlet />
      </main>
    </div>
  );
}

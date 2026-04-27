import { Outlet } from "react-router-dom";
import { Toaster } from '@/components/ui/sonner';
import { FloatingScrollToTop } from '@/components/FloatingScrollToTop';
import { OfflineBanner } from '@/components/OfflineBanner';

export function RootLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-brand-background text-brand-text font-sans">
      <OfflineBanner />
      <div className="flex-grow">
        <Outlet />
      </div>
      <FloatingScrollToTop />
      <Toaster richColors />
    </div>
  );
}

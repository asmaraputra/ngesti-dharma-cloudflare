import { Outlet } from "react-router-dom";
import { Toaster } from '@/components/ui/sonner';
import { FloatingScrollToTop } from '@/components/FloatingScrollToTop';

export function RootLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-brand-background text-brand-text font-sans">
      <main className="flex-grow">
        <Outlet />
      </main>
      <FloatingScrollToTop />
      <Toaster richColors />
    </div>
  );
}
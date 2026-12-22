import { useState, useEffect } from 'react';
import { ArrowUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { scrollToTop } from '@/lib/smooth-scroll';
import { cn } from '@/lib/utils';

export function FloatingScrollToTop() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const next = window.scrollY > 300;
      setIsVisible((prev) => (prev === next ? prev : next));
    };

    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      className={cn(
        'fixed bottom-8 right-8 z-40 transition-[transform,opacity] duration-300 ease-smooth motion-reduce:transition-none',
        isVisible
          ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
          : 'pointer-events-none translate-y-2 scale-95 opacity-0',
      )}
      aria-hidden={!isVisible}
    >
      <Button
        onClick={() => scrollToTop()}
        size="icon"
        tabIndex={isVisible ? 0 : -1}
        className="bg-brand-accent text-white hover:bg-brand-accent-hover shadow-floating hover:shadow-elegant rounded-full min-h-touch min-w-touch"
        aria-label="Kembali ke atas"
        title="Kembali ke atas"
      >
        <ArrowUp className="h-5 w-5" />
        <span className="sr-only">Kembali ke atas</span>
      </Button>
    </div>
  );
}
import { useRef } from 'react';
import { NavLink } from 'react-router-dom';
import type { NavLinkProps } from 'react-router-dom';

// Map public nav routes to their lazy chunk importers. These must mirror
// the React.lazy() calls in main.tsx so the browser module cache is hit
// (same specifier → same chunk) and the download starts before the click.
const PREFETCH_MAP: Record<string, () => Promise<unknown>> = {
  '/':        () => import('@/pages/HomePage'),
  '/blog':    () => import('@/pages/BlogPage'),
  '/gallery': () => import('@/pages/GalleryPage'),
  '/buku':    () => import('@/pages/BooksPage'),
  '/about':   () => import('@/pages/AboutPage'),
};

type PrefetchLinkProps = NavLinkProps & {
  to: string;
};

/**
 * Drop-in NavLink replacement that kicks off the target route's JS chunk
 * download on hover/focus, before the user clicks. This gives the lazy
 * chunk a head-start so navigation feels instant.
 *
 * Uses a ref so the import is fired at most once per link instance,
 * regardless of how many times the user hovers.
 */
export function PrefetchLink({ to, onMouseEnter, onFocus, ...props }: PrefetchLinkProps) {
  const hasCalledRef = useRef(false);

  const prefetch = () => {
    if (hasCalledRef.current) return;
    const importer = PREFETCH_MAP[to];
    if (importer) {
      hasCalledRef.current = true;
      importer().catch(() => {
        // Prefetch failure is non-fatal — navigation still works via React.lazy.
        hasCalledRef.current = false;
      });
    }
  };

  return (
    <NavLink
      to={to}
      onMouseEnter={(e) => {
        prefetch();
        onMouseEnter?.(e);
      }}
      onFocus={(e) => {
        prefetch();
        onFocus?.(e);
      }}
      {...props}
    />
  );
}

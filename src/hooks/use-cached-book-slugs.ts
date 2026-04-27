import { useEffect, useState } from 'react';
import { listCachedSlugs, subscribeOfflineBooks } from '@/lib/offline-books';

export function useCachedBookSlugs(): Set<string> {
  const [slugs, setSlugs] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    let mounted = true;

    const refresh = () => {
      void listCachedSlugs().then((next) => {
        if (mounted) setSlugs(next);
      });
    };

    refresh();
    const unsubscribe = subscribeOfflineBooks(() => refresh());
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  return slugs;
}

export interface BookProgress {
  page: number;
  total: number;
  updatedAt: number;
}

const storageKey = (slug: string) => `book-progress-${slug}`;

export function getBookProgress(slug: string): BookProgress | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey(slug));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BookProgress>;
    if (
      typeof parsed?.page !== 'number' ||
      typeof parsed?.total !== 'number' ||
      typeof parsed?.updatedAt !== 'number'
    ) {
      return null;
    }
    return parsed as BookProgress;
  } catch {
    return null;
  }
}

export function setBookProgress(slug: string, page: number, total: number): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: BookProgress = { page, total, updatedAt: Date.now() };
    window.localStorage.setItem(storageKey(slug), JSON.stringify(payload));
  } catch {
    // localStorage may be unavailable (private mode, quota, etc.)
  }
}

export function getProgressPercent(progress: BookProgress | null): number {
  if (!progress || progress.total <= 0) return 0;
  return Math.min(100, Math.round(((progress.page + 1) / progress.total) * 100));
}

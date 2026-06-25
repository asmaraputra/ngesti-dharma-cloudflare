export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}
// Dharma Sanctuary Types
export type ArticleStatus = 'draft' | 'published';
export type BookStatus = 'published' | 'private';

export interface Article {
  id: string; // Will be the same as slug for DO keying
  slug: string;
  title: string;
  author: string;
  date: string;
  imageUrl: string;
  excerpt: string;
  content: string;
  category?: string;
  status?: ArticleStatus;
}

// List/card views never render the full HTML body. Omitting `content`
// keeps list payloads small (no full article bodies over the wire).
export type ArticleSummary = Omit<Article, 'content'>;

export interface Category {
  id: string;
  name: string;
  created_at?: string;
}
export interface GalleryImage {
  id: string;
  src: string;
  alt: string;
  title?: string;
  created_at?: string;
}

export interface DigitalBook {
  id: string;
  slug: string;
  title: string;
  coverUrl: string;
  pdfUrl: string;
  status: BookStatus;
  pageCount?: number;
  pageImagesReady?: boolean;
  pageImagesUrl?: string;
  author?: string;
  description?: string;
  category?: string;
  year?: number;
  created_at?: string;
  updated_at?: string;
}

export interface DigitalBookAdmin extends DigitalBook {
  coverKey: string;
  pdfKey: string;
  pageImageManifestKey?: string;
  pageImageVersion?: number;
}

export interface BookPageImage {
  index: number;
  imageUrl: string;
  thumbUrl: string;
  width: number;
  height: number;
  size: number;
  contentType: string;
  /** Optional high-resolution tile (~2400px) used by the WebGL reader at zoom > 1.4. */
  hqUrl?: string;
  hqWidth?: number;
  hqHeight?: number;
}

export interface BookPageImageManifest {
  version: number;
  pageCount: number;
  pages: BookPageImage[];
}

export interface PuraEvent {
  id: string;
  title: string;
  date: string; // ISO date string
  startTime: string; // HH:mm format
  endTime: string; // HH:mm format
  description?: string;
  location?: string;
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface ArticleListResponse {
  items: ArticleSummary[];
  pagination: PaginationInfo;
}

export interface BookListResponse {
  items: DigitalBook[];
  pagination: PaginationInfo;
}

export interface AnalyticsCategoryStat {
  name: string;
  count: number;
}

export interface AnalyticsRecentArticle {
  slug: string;
  title: string;
  status: string | null;
  date: string;
  category: string | null;
}

export interface AnalyticsRecentBook {
  slug: string;
  title: string;
  status: string;
  author: string | null;
  year: number | null;
  category: string | null;
  created_at: string;
}

export interface AnalyticsTrendPoint {
  day: string;
  articles: number;
  books: number;
  gallery: number;
}

export interface ErrorLog {
  id: string;
  message: string;
  stack: string | null;
  url: string | null;
  user_agent: string | null;
  timestamp: string;
  severity: string;
  component_stack: string | null;
  source: string | null;
  lineno: number | null;
  colno: number | null;
}

export interface ErrorLogListResponse {
  items: ErrorLog[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ErrorLogSummary {
  total: number;
  errors: number;
  warnings: number;
  last24h: number;
}

export interface AnalyticsOverview {
  articles: {
    total: number;
    published: number;
    draft: number;
    byCategory: AnalyticsCategoryStat[];
    recent: AnalyticsRecentArticle[];
  };
  books: {
    total: number;
    published: number;
    private: number;
    totalPages: number;
    byCategory: AnalyticsCategoryStat[];
    recent: AnalyticsRecentBook[];
  };
  gallery: {
    total: number;
  };
  visitors: {
    total: number;
    today: number;
  };
  trend: AnalyticsTrendPoint[];
}

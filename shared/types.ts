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

// Prev/next neighbours + latest sidebar items for the article detail page.
// Served by GET /articles/:slug/adjacent so the client avoids fetching the
// full article list to compute adjacency.
export interface AdjacentArticlesResponse {
  previous: ArticleSummary | null;
  next: ArticleSummary | null;
  latest: ArticleSummary[];
}

export interface BookListResponse {
  items: DigitalBook[];
  pagination: PaginationInfo;
}

export interface AnalyticsCategoryStat {
  name: string;
  count: number;
}

// ponytail: shapes only used inside AnalyticsOverview
interface AnalyticsRecentArticle {
  slug: string;
  title: string;
  status: string | null;
  date: string;
  category: string | null;
}

interface AnalyticsRecentBook {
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

export type ErrorLogCategory =
  | 'pdf_reader'
  | 'network'
  | 'auth'
  | 'ui_bug'
  | 'third_party'
  | 'other';

export interface ErrorLogTriageResult {
  category: ErrorLogCategory;
  urgency: number;
  ambiguous: boolean;
  isAppBug: number;
  updatedAt: string;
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
  triage_category?: ErrorLogCategory | null;
  triage_urgency?: number | null;
  triage_ambiguous?: number | null;
  triage_updated_at?: string | null;
}

export type DecisionCheckStatus = 'pass' | 'warn' | 'fail';
export type QualityGateOverall = 'ready' | 'review' | 'not_ready';

export interface QualityCheckItem {
  id: string;
  label: string;
  status: DecisionCheckStatus;
  probability: number;
  detail: string;
}

export interface QualityGateResult {
  overall: QualityGateOverall;
  score: number;
  maxScore: number;
  checks: QualityCheckItem[];
}

export interface CategorySuggestionOption {
  category: string;
  probability: number;
}

export interface CategorySuggestionResult {
  status: 'suggested' | 'ambiguous' | 'no_match';
  suggestedCategory: string | null;
  fitsProbability: number;
  ambiguous: boolean;
  options: CategorySuggestionOption[];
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

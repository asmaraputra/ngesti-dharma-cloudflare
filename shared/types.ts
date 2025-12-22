export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}
// Dharma Sanctuary Types
export type ArticleStatus = 'draft' | 'published';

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

export interface Category {
  id: string;
  name: string;
  created_at?: string;
}
export interface GalleryImage {
  id: string;
  src: string;
  alt: string;
  created_at?: string;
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
  items: Article[];
  pagination: PaginationInfo;
}
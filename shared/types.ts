export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}
// Minimal real-world chat example types (shared by frontend and worker)
export interface User {
  id: string;
  name: string;
}
export interface Chat {
  id: string;
  title: string;
}
export interface ChatMessage {
  id: string;
  chatId: string;
  userId: string;
  text: string;
  ts: number; // epoch millis
}
// Dharma Sanctuary Types
export interface Article {
  id: string; // Will be the same as slug for DO keying
  slug: string;
  title:string;
  author: string;
  date: string;
  imageUrl: string;
  excerpt: string;
  content: string;
}
export interface GalleryImage {
  id: string;
  src: string;
  alt: string;
}
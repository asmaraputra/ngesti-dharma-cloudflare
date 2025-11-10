/**
 * Application entities for Durable Objects.
 */
import { IndexedEntity } from "./core-utils";
import type { Article, GalleryImage } from "@shared/types";
import { MOCK_ARTICLES, MOCK_GALLERY_IMAGES } from "@shared/mock-data";
// ARTICLE ENTITY: one DO instance per article, keyed by slug
export class ArticleEntity extends IndexedEntity<Article> {
  static readonly entityName = "article";
  static readonly indexName = "articles";
  static readonly initialState: Article = {
    id: "",
    slug: "",
    title: "",
    author: "",
    date: "",
    imageUrl: "",
    excerpt: "",
    content: "",
  };
  static seedData = MOCK_ARTICLES;
}
// GALLERY IMAGE ENTITY: one DO instance per image
export class GalleryImageEntity extends IndexedEntity<GalleryImage> {
  static readonly entityName = "galleryImage";
  static readonly indexName = "galleryImages";
  static readonly initialState: GalleryImage = {
    id: "",
    src: "",
    alt: "",
  };
  static seedData = MOCK_GALLERY_IMAGES;
}
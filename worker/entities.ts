/**
 * Minimal real-world demo: One Durable Object instance per entity (User, ChatBoard), with Indexes for listing.
 */
import { IndexedEntity } from "./core-utils";
import type { User, Chat, ChatMessage, Article, GalleryImage } from "@shared/types";
import { MOCK_ARTICLES, MOCK_CHAT_MESSAGES, MOCK_CHATS, MOCK_USERS, MOCK_GALLERY_IMAGES } from "@shared/mock-data";
// USER ENTITY: one DO instance per user
export class UserEntity extends IndexedEntity<User> {
  static readonly entityName = "user";
  static readonly indexName = "users";
  static readonly initialState: User = { id: "", name: "" };
  static seedData = MOCK_USERS;
}
// CHAT BOARD ENTITY: one DO instance per chat board, stores its own messages
export type ChatBoardState = Chat & { messages: ChatMessage[] };
const SEED_CHAT_BOARDS: ChatBoardState[] = MOCK_CHATS.map(c => ({
  ...c,
  messages: MOCK_CHAT_MESSAGES.filter(m => m.chatId === c.id),
}));
export class ChatBoardEntity extends IndexedEntity<ChatBoardState> {
  static readonly entityName = "chat";
  static readonly indexName = "chats";
  static readonly initialState: ChatBoardState = { id: "", title: "", messages: [] };
  static seedData = SEED_CHAT_BOARDS;
  async listMessages(): Promise<ChatMessage[]> {
    const { messages } = await this.getState();
    return messages;
  }
  async sendMessage(userId: string, text: string): Promise<ChatMessage> {
    const msg: ChatMessage = { id: crypto.randomUUID(), chatId: this.id, userId, text, ts: Date.now() };
    await this.mutate(s => ({ ...s, messages: [...s.messages, msg] }));
    return msg;
  }
}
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
  // The 'id' property in the state is for satisfying the generic constraint.
  // We ensure id and slug are the same for keying.
  static override keyOf(state: Article): string { return state.slug; }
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
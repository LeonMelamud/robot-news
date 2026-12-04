export declare const DEFAULT_BASE_URL: 'https://robot-new.com';
export declare const VERSION: string;

export type Category =
  | 'industry-news'
  | 'research'
  | 'humanoids'
  | 'industrial-robots'
  | 'drones'
  | 'ai-automation';

export declare const CATEGORIES: readonly Category[];

export interface Article {
  id: string;
  slug?: string;
  title: string;
  description: string | null;
  url: string;
  publishedAt: string;
  author: string | null;
  imageUrl: string | null;
  source: { name: string; [key: string]: unknown } | null;
  category: { name: string; slug: Category; [key: string]: unknown } | null;
  [key: string]: unknown;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
  nextCursor?: string | null;
  next?: string | null;
}

export interface ListArticlesParams {
  search?: string;
  category?: Category;
  /** Tag slug from listTags(), e.g. boston-dynamics or lidar */
  tag?: string;
  source?: string;
  /** 1-100 */
  limit?: number;
  page?: number;
  cursor?: string;
}

export interface Source {
  name: string;
  websiteUrl: string;
  enabled: boolean;
  lastFetchStatus: string | null;
  lastSuccessAt: string | null;
  articleCount: number;
  [key: string]: unknown;
}

export interface CategoryCount {
  name: string;
  slug: Category;
  articleCount: number;
  [key: string]: unknown;
}

export interface RobotNewsOptions {
  baseUrl?: string;
  fetch?: typeof fetch;
  userAgent?: string;
}

export declare class RobotNewsError extends Error {
  status?: number;
  code?: string;
  body?: unknown;
}

export declare class RobotNews {
  constructor(options?: RobotNewsOptions);
  readonly baseUrl: string;
  request<T = unknown>(path: string, params?: Record<string, unknown>): Promise<T>;
  listArticles(params?: ListArticlesParams): Promise<{ data: Article[]; pagination: Pagination }>;
  iterateArticles(params?: Omit<ListArticlesParams, 'page'>): AsyncGenerator<Article, void, unknown>;
  getArticle(idOrSlug: string): Promise<Article>;
  listTrending(params?: { limit?: number }): Promise<Article[]>;
  listLatestBySource(params?: { category?: Category }): Promise<Article[]>;
  listTags(params?: { limit?: number }): Promise<Array<{ name: string; slug: string; [key: string]: unknown }>>;
  listSources(params?: { enabled?: boolean; status?: 'failed' | 'success' | 'disabled' }): Promise<Source[]>;
  listCategories(): Promise<CategoryCount[]>;
  getStats(params?: { top?: number }): Promise<Record<string, unknown>>;
  listJobs(params?: { limit?: number }): Promise<Array<Record<string, unknown>>>;
  listStocks(params?: { symbols?: string }): Promise<Array<Record<string, unknown>>>;
}

export default RobotNews;

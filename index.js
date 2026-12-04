/**
 * Robot News SDK: a small client for the public Robot News REST API (https://robot-new.com).
 *
 * Read-only, free, no account or API key. Zero dependencies; works in Node 18+, Deno, Bun
 * and browsers (anything with fetch).
 */

export const DEFAULT_BASE_URL = 'https://robot-new.com';
export const VERSION = '1.0.0';

export const CATEGORIES = Object.freeze([
  'industry-news',
  'research',
  'humanoids',
  'industrial-robots',
  'drones',
  'ai-automation',
]);

/** Error for any non-2xx answer, carrying the API's error code and HTTP status. */
export class RobotNewsError extends Error {
  constructor(message, { status, code, body } = {}) {
    super(message);
    this.name = 'RobotNewsError';
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/** Drop trailing slashes without a regex (a `/\/+$/` replace is polynomial on long input). */
function trimTrailingSlashes(url) {
  let end = url.length;
  while (end > 0 && url[end - 1] === '/') end--;
  return url.slice(0, end);
}

function query(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

export class RobotNews {
  /**
   * @param {{ baseUrl?: string, fetch?: typeof fetch, userAgent?: string }} [options]
   */
  constructor(options = {}) {
    this.baseUrl = trimTrailingSlashes(options.baseUrl ?? DEFAULT_BASE_URL);
    this.fetch = options.fetch ?? globalThis.fetch;
    if (typeof this.fetch !== 'function') {
      throw new Error('No fetch available: pass options.fetch or use Node 18+');
    }
    this.userAgent = options.userAgent ?? `robot-news-sdk/${VERSION} (+https://github.com/LeonMelamud/robot-news)`;
  }

  async request(path, params) {
    const url = `${this.baseUrl}/api/v1${path}${query(params)}`;
    const headers = { Accept: 'application/json' };
    if (typeof window === 'undefined') headers['User-Agent'] = this.userAgent;
    const res = await this.fetch(url, { headers });
    let body;
    try {
      body = await res.json();
    } catch {
      body = undefined;
    }
    if (!res.ok) {
      const error = body && body.error;
      throw new RobotNewsError(
        (error && error.message) || `Robot News API returned HTTP ${res.status} for ${path}`,
        { status: res.status, code: error && error.code, body }
      );
    }
    return body;
  }

  /** Search and list articles, newest first: `{ data, pagination }`. */
  listArticles(params = {}) {
    return this.request('/news/', params);
  }

  /** Every article matching the filters, following `pagination.nextCursor` page by page. */
  async *iterateArticles(params = {}) {
    const { page: _page, cursor: start, ...filters } = params;
    let cursor = start;
    for (;;) {
      const { data, pagination } = await this.listArticles({ ...filters, cursor });
      yield* data;
      if (!pagination || !pagination.hasNext || !pagination.nextCursor) return;
      cursor = pagination.nextCursor;
    }
  }

  /** One article by id or slug. Throws RobotNewsError with status 404 when there is none. */
  async getArticle(idOrSlug) {
    if (!idOrSlug) throw new TypeError('getArticle needs an article id or slug');
    const body = await this.request(`/news/${encodeURIComponent(idOrSlug)}/`);
    return body && body.data !== undefined ? body.data : body;
  }

  /** Most-viewed articles. */
  async listTrending(params = {}) {
    return (await this.request('/news/trending/', params)).data;
  }

  /** The newest article from each source, optionally in one category. */
  async listLatestBySource(params = {}) {
    return (await this.request('/news/latest-by-source/', params)).data;
  }

  /** Popular tags (companies and technologies) with article counts. */
  async listTags(params = {}) {
    return (await this.request('/tags/', params)).data;
  }

  /** The RSS sources the feed reads, with fetch status. */
  async listSources(params = {}) {
    return (await this.request('/sources/', params)).data;
  }

  /** The 6 categories with article counts. */
  async listCategories() {
    return (await this.request('/sources/categories/')).data;
  }

  /** Aggregate statistics: totals, per-category and per-source counts. */
  getStats(params = {}) {
    return this.request('/stats/', params);
  }

  /** Open robotics jobs. */
  async listJobs(params = {}) {
    return (await this.request('/jobs/', params)).data;
  }

  /** Quotes for a fixed list of robotics ETFs and stocks (empty when the quote provider is down). */
  listStocks(params = {}) {
    return this.request('/stocks/', params);
  }
}

export default RobotNews;

# robot-news

Official SDK, CLI and agent plugin for [Robot News](https://robot-new.com), a free daily robotics
news feed. Robot News collects robotics, drone, research and AI news from leading publications
once a day (00:00 UTC), removes duplicates and sorts it into 6 categories.

Free, read-only, no account or API key.

## CLI

```sh
npx robot-news search humanoid --limit 5
npx robot-news latest --category drones
npx robot-news article <id> --json
npx robot-news --help
```

Commands: `search`, `latest`, `article`, `trending`, `categories`, `sources`, `tags`, `stats`,
`jobs`, `stocks`. Add `--json` for machine-readable output.

## SDK

```sh
npm install robot-news
```

```js
import { RobotNews } from 'robot-news';

const news = new RobotNews();

const { data, pagination } = await news.listArticles({ search: 'humanoid', category: 'humanoids', limit: 10 });
for (const article of data) console.log(article.title, article.url, article.source?.name);

// Every match, following the cursor page by page
for await (const article of news.iterateArticles({ tag: 'boston-dynamics' })) {
  console.log(article.title);
}

const article = await news.getArticle(data[0].id);
const categories = await news.listCategories();
```

Methods: `listArticles`, `iterateArticles`, `getArticle`, `listTrending`, `listLatestBySource`,
`listTags`, `listSources`, `listCategories`, `getStats`, `listJobs`, `listStocks`. Errors throw
`RobotNewsError` with the HTTP `status` and the API's error `code`. Types are included.

Works in Node 18+, Deno, Bun and browsers. Zero dependencies.

## For AI agents

- **MCP server**: `https://robot-new.com/api/mcp/` (streamable HTTP), listed in the official MCP
  Registry as `com.robot-new/news`.

  ```json
  { "mcpServers": { "robot-news": { "type": "streamable-http", "url": "https://robot-new.com/api/mcp/" } } }
  ```

- **Docs MCP server**: `https://robot-new.com/api/mcp/docs/` (`search_docs`, `get_doc` over the API and
  MCP docs, llms.txt and the guides), listed as `com.robot-new/docs`. Both servers are in `mcp.json`.

- **Agent Plugin**: this repository is an [Agent Plugin](https://agent-plugins.org): `plugin.json`,
  `mcp.json` and the `skills/robot-news` skill.
- **Rules for coding agents**: [AGENTS.md](AGENTS.md).
- **REST API**: [OpenAPI 3.1](https://robot-new.com/api/openapi.json) ·
  [developer docs](https://robot-new.com/developers/) · [llms.txt](https://robot-new.com/llms.txt)

Headlines and summaries come from third-party publishers: link to each article's original `url`.

## License

MIT. Built by [Leon Melamud](https://robot-new.com/about/).

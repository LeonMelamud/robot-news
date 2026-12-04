#!/usr/bin/env node
/**
 * robot-news: command line for the Robot News API (https://robot-new.com).
 * Run `robot-news --help`.
 */

import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { CATEGORIES, RobotNews, RobotNewsError, VERSION } from './index.js';

const HELP = `robot-news ${VERSION}: read the Robot News robotics feed from the terminal

Usage: robot-news <command> [arguments] [options]

Commands:
  search <words>        Search articles (title, summary, author)
  latest                Newest articles
  article <id|slug>     One article
  trending              Most-viewed articles
  categories            The 6 categories with article counts
  sources               RSS sources and their fetch status
  tags                  Popular tags (companies, technologies)
  stats                 Totals per category and source
  jobs                  Open robotics jobs
  stocks                Robotics stock and ETF quotes

Options:
  --category <slug>     ${CATEGORIES.join(', ')}
  --tag <slug>          Tag from \`robot-news tags\`, e.g. boston-dynamics
  --limit <n>           How many results
  --page <n>            Page of search results
  --enabled             sources: active sources only
  --json                Print the raw JSON
  --base-url <url>      API origin (default https://robot-new.com)
  -h, --help            Show this help
  -v, --version         Show the version

Examples:
  robot-news search humanoid --limit 5
  robot-news latest --category drones --json
  robot-news article <id> --json

Free, no API key. Docs: https://robot-new.com/developers/`;

const FLAGS_WITH_VALUES = new Set(['category', 'tag', 'limit', 'page', 'base-url']);

export function parseArgs(argv) {
  const positional = [];
  const options = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') options.help = true;
    else if (arg === '-v' || arg === '--version') options.version = true;
    else if (arg.startsWith('--')) {
      const [name, inline] = arg.slice(2).split(/=(.*)/s, 2);
      if (FLAGS_WITH_VALUES.has(name)) {
        const value = inline ?? argv[++i];
        if (value === undefined) throw new Error(`--${name} needs a value`);
        options[name] = value;
      } else {
        options[name] = true;
      }
    } else positional.push(arg);
  }
  return { command: positional[0], args: positional.slice(1), options };
}

function line(article) {
  const date = (article.publishedAt || '').slice(0, 10);
  const meta = [date, article.source && article.source.name, article.category && article.category.slug]
    .filter(Boolean)
    .join(' · ');
  return `${article.title}\n  ${meta}\n  ${article.url}${article.id ? `\n  id: ${article.id}` : ''}`;
}

function table(rows, columns) {
  return rows.map(row => columns.map(column => String(row[column] ?? '')).join('\t')).join('\n');
}

export async function run(argv, { client, out = console.log } = {}) {
  const { command, args, options } = parseArgs(argv);
  if (options.version) return out(VERSION);
  if (options.help || !command) return out(HELP);

  const api = client ?? new RobotNews({ baseUrl: options['base-url'] });
  const limit = options.limit === undefined ? undefined : Number(options.limit);
  const print = (value, text) => out(options.json ? JSON.stringify(value, null, 2) : text(value));

  switch (command) {
    case 'search': {
      const search = args.join(' ');
      if (!search && !options.tag && !options.category) throw new Error('search needs words, --tag or --category');
      const result = await api.listArticles({
        search,
        category: options.category,
        tag: options.tag,
        limit: limit ?? 10,
        page: options.page,
      });
      return print(result, r =>
        r.data.length
          ? `${r.data.map(line).join('\n\n')}\n\n${r.pagination.total} result(s), page ${r.pagination.page} of ${r.pagination.totalPages}`
          : 'No articles found.'
      );
    }
    case 'latest': {
      const result = await api.listArticles({ category: options.category, tag: options.tag, limit: limit ?? 10 });
      return print(result, r => r.data.map(line).join('\n\n') || 'No articles found.');
    }
    case 'article': {
      if (!args[0]) throw new Error('article needs an id or slug');
      const article = await api.getArticle(args[0]);
      return print(article, a => `${line(a)}\n\n${a.description ?? ''}`.trim());
    }
    case 'trending':
      return print(await api.listTrending({ limit }), rows => rows.map(line).join('\n\n') || 'Nothing trending yet.');
    case 'categories':
      return print(await api.listCategories(), rows => table(rows, ['slug', 'articleCount', 'name']));
    case 'sources':
      return print(await api.listSources({ enabled: options.enabled ? true : undefined }), rows =>
        table(rows, ['name', 'enabled', 'lastFetchStatus', 'articleCount', 'websiteUrl'])
      );
    case 'tags':
      return print(await api.listTags({ limit }), rows => table(rows, ['slug', 'count', 'name']));
    case 'stats':
      return print(await api.getStats(), stats => JSON.stringify(stats.overview ?? stats, null, 2));
    case 'jobs':
      return print(await api.listJobs({ limit }), rows => table(rows, ['title', 'company', 'location', 'url']));
    case 'stocks':
      return print(await api.listStocks(), rows => table(rows, ['symbol', 'price', 'changePct', 'name']));
    default:
      throw new Error(`Unknown command "${command}". Run robot-news --help.`);
  }
}

function isMain() {
  try {
    return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
}

if (isMain()) {
  run(process.argv.slice(2)).catch(error => {
    const prefix = error instanceof RobotNewsError && error.status ? `HTTP ${error.status}: ` : '';
    console.error(`robot-news: ${prefix}${error.message}`);
    process.exitCode = 1;
  });
}

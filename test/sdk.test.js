import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { RobotNews, RobotNewsError } from '../index.js';
import { parseArgs, run } from '../cli.js';

function fakeFetch(routes) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    const path = new URL(url).pathname + new URL(url).search;
    const match = routes.find(([prefix]) => path.startsWith(prefix));
    const [, status, body] = match ?? ['', 404, { error: { code: 'NOT_FOUND', message: 'nope', status: 404 } }];
    return { ok: status < 400, status, json: async () => body };
  };
  return { fetch, calls };
}

const article = {
  id: 'a1',
  title: 'Atlas update',
  description: 'Summary',
  url: 'https://example.com/a',
  publishedAt: '2026-12-01T00:00:00.000Z',
  source: { name: 'The Robot Report' },
  category: { name: 'Humanoids', slug: 'humanoids' },
};

describe('RobotNews', () => {
  it('builds the query string and skips empty params', async () => {
    const { fetch, calls } = fakeFetch([['/api/v1/news/', 200, { data: [article], pagination: { hasNext: false } }]]);
    const api = new RobotNews({ fetch });
    const { data } = await api.listArticles({ search: 'atlas bot', category: 'humanoids', tag: '', limit: 5 });
    assert.equal(data[0].id, 'a1');
    assert.equal(calls[0].url, 'https://robot-new.com/api/v1/news/?search=atlas+bot&category=humanoids&limit=5');
    assert.equal(calls[0].init.headers.Accept, 'application/json');
  });

  it('follows nextCursor in iterateArticles', async () => {
    let page = 0;
    const fetch = async url => {
      page++;
      const cursor = new URL(url).searchParams.get('cursor');
      assert.equal(cursor, page === 1 ? null : 'c2');
      return {
        ok: true,
        status: 200,
        json: async () =>
          page === 1
            ? { data: [article], pagination: { hasNext: true, nextCursor: 'c2' } }
            : { data: [{ ...article, id: 'a2' }], pagination: { hasNext: false, nextCursor: null } },
      };
    };
    const ids = [];
    for await (const a of new RobotNews({ fetch }).iterateArticles({ tag: 'lidar' })) ids.push(a.id);
    assert.deepEqual(ids, ['a1', 'a2']);
  });

  it('throws RobotNewsError with the API error code and status', async () => {
    const { fetch } = fakeFetch([]);
    await assert.rejects(new RobotNews({ fetch }).getArticle('missing'), err => {
      assert.ok(err instanceof RobotNewsError);
      assert.equal(err.status, 404);
      assert.equal(err.code, 'NOT_FOUND');
      return true;
    });
  });

  it('unwraps data for list helpers and encodes ids', async () => {
    const { fetch, calls } = fakeFetch([
      ['/api/v1/sources/categories/', 200, { data: [{ slug: 'drones', articleCount: 3 }], count: 1 }],
      ['/api/v1/news/a%2Fb/', 200, { data: article }],
    ]);
    const api = new RobotNews({ fetch, baseUrl: 'https://robot-new.com/' });
    assert.deepEqual(await api.listCategories(), [{ slug: 'drones', articleCount: 3 }]);
    assert.equal((await api.getArticle('a/b')).id, 'a1');
    assert.equal(calls[1].url, 'https://robot-new.com/api/v1/news/a%2Fb/');
  });
});

describe('cli', () => {
  it('parses commands, values and flags', () => {
    assert.deepEqual(parseArgs(['search', 'humanoid', 'robots', '--limit', '5', '--json', '--tag=lidar']), {
      command: 'search',
      args: ['humanoid', 'robots'],
      options: { limit: '5', json: true, tag: 'lidar' },
    });
    assert.throws(() => parseArgs(['search', '--limit']), /needs a value/);
  });

  it('prints search results as text or JSON', async () => {
    const { fetch } = fakeFetch([
      ['/api/v1/news/', 200, { data: [article], pagination: { total: 1, page: 1, totalPages: 1 } }],
    ]);
    const client = new RobotNews({ fetch });
    const lines = [];
    await run(['search', 'atlas'], { client, out: s => lines.push(s) });
    assert.match(lines[0], /Atlas update\n {2}2026-12-01 · The Robot Report · humanoids\n {2}https:\/\/example.com\/a/);
    await run(['search', 'atlas', '--json'], { client, out: s => lines.push(s) });
    assert.equal(JSON.parse(lines[1]).data[0].id, 'a1');
  });

  it('shows help without a command and rejects unknown commands', async () => {
    const lines = [];
    await run([], { out: s => lines.push(s) });
    assert.match(lines[0], /Usage: robot-news <command>/);
    await assert.rejects(run(['nope'], { client: new RobotNews({ fetch: fakeFetch([]).fetch }) }), /Unknown command/);
  });
});

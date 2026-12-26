import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import { discoverFeedUrl, isHtmlDocument } from '../src/host/feeds.js';

const htmlPage = '<!DOCTYPE html><html><head><title>China - Nikkei Asia</title></head><body>News</body></html>';
assert.equal(isHtmlDocument(htmlPage, 'text/html; charset=utf-8'), true);
assert.equal(isHtmlDocument('<html><body>News</body></html>', 'text/plain'), true);
assert.equal(isHtmlDocument('<?xml version="1.0"?><rss version="2.0"><channel/></rss>', 'application/rss+xml'), false);
assert.equal(isHtmlDocument('<?xml version="1.0"?><rss version="2.0"><channel/></rss>', 'text/html'), false);

const discoveryPage = `<!doctype html><html><head>
  <link href="/feeds/news.xml?lang=en&amp;region=asia" type="application/rss+xml" rel="alternate home">
</head></html>`;
assert.equal(discoverFeedUrl(discoveryPage, 'https://example.test/blog/'), 'https://example.test/feeds/news.xml?lang=en&region=asia');
assert.equal(discoverFeedUrl('<link rel="alternate" type="application/atom+xml" href="https://feeds.example.test/atom">', 'https://example.test/'), 'https://feeds.example.test/atom');
assert.equal(discoverFeedUrl('<link rel="alternate" type="application/rss+xml" href="javascript:alert(1)">', 'https://example.test/'), undefined);
assert.equal(discoverFeedUrl('<link rel="alternate" type="application/rss+xml" href="https://example.test/">', 'https://example.test/'), undefined);
assert.equal(discoverFeedUrl(htmlPage, 'https://example.test/'), undefined);

const home = mkdtempSync(join(tmpdir(), 'dsh-rss-subscriptions-'));
globalThis.__rssSubTestHome = home;
const built = await build({
  stdin: {
    contents: "export { RssService } from './src/host/service.js'; export { RssStore } from './src/host/store.js';",
    resolveDir: process.cwd(),
    sourcefile: 'subscription-test.js',
    loader: 'js',
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
  plugins: [{
    name: 'framework-only',
    setup(builder) {
      builder.onResolve({ filter: /^@deepseek-ai\// }, (args) => ({ path: args.path, namespace: 'framework' }));
      builder.onLoad({ filter: /.*/, namespace: 'framework' }, () => ({ contents: `export class TypertRemoteService {};
        export const Remote = () => () => {};
        export const resolveDshHome = () => globalThis.__rssSubTestHome;
        export const defineTool = x => x;
        export const createSystemMessage = x => x;
        export const createUserMessage = x => x;
        export async function createRouteDispatcher(env, options) {
          return { kind: 'test-route', options, async close() {} };
        }` }));
    },
  }],
});
const { RssService, RssStore } = await import('data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].text).toString('base64'));

const store = new RssStore();
await store.load();
const service = Object.create(RssService.prototype);
service.store = store;
service.ready = Promise.resolve();

const routes = new Map();
const calls = [];
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input) => {
  const url = String(input);
  calls.push(url);
  const route = routes.get(url);
  if (!route) throw new TypeError('fetch failed');
  return {
    ok: (route.status ?? 200) >= 200 && (route.status ?? 200) < 300,
    status: route.status ?? 200,
    url,
    headers: new Headers({ 'content-type': route.type ?? 'application/rss+xml' }),
    arrayBuffer: async () => new TextEncoder().encode(route.body).buffer,
  };
};

const rss = `<rss version="2.0"><channel><title>Example Feed</title><link>https://example.test/</link>
  <item><title>First story</title><link>https://example.test/first</link><guid>first</guid></item>
</channel></rss>`;

try {
  // A normal web page must produce an actionable error and leave no broken subscription.
  const target = 'https://asia.nikkei.com/location/east-asia/china';
  routes.set(target, { type: 'text/html; charset=utf-8', body: htmlPage });
  await assert.rejects(() => service.addSubscription({ url: target }), /普通网页.*不是 RSS\/Atom 订阅源/);
  assert.equal(store.data.subscriptions.length, 0, 'an HTML page without a feed must not be persisted');
  assert.deepEqual(calls, [target], 'an HTML page without discovery needs only the original request');

  // Standard HTML auto-discovery resolves a relative feed link and stores that canonical URL.
  const page = 'https://blog.example/posts/';
  const feed = 'https://blog.example/feed.xml';
  routes.set(page, { type: 'text/html', body: '<!doctype html><html><head><link rel="alternate" type="application/rss+xml" href="/feed.xml"></head></html>' });
  routes.set(feed, { type: 'application/rss+xml', body: rss });
  const discovered = await service.addSubscription({ url: page });
  assert.equal(discovered.url, feed);
  assert.equal(discovered.name, 'Example Feed');
  assert.equal(discovered.entryCount, 1);
  assert.equal(discovered.status, 'ok');
  assert.equal(store.data.subscriptions.length, 1);
  assert.equal(store.data.subscriptions[0].url, feed);
  assert.equal(store.data.subscriptions[0].entries[0].title, 'First story');

  // The same page now resolves to an existing subscription and must not duplicate it.
  await assert.rejects(() => service.addSubscription({ url: page }), /该订阅已存在/);
  assert.equal(store.data.subscriptions.length, 1);

  // Content that is neither HTML nor a recognized feed is rejected instead of saved as broken.
  const invalid = 'https://not-a-feed.example/data';
  routes.set(invalid, { type: 'application/json', body: '{"hello":"world"}' });
  await assert.rejects(() => service.addSubscription({ url: invalid }), /无法识别为 RSS\/Atom 订阅源/);
  assert.equal(store.data.subscriptions.length, 1);

  // A transient network failure keeps the existing retry-friendly subscription behavior.
  const offline = 'https://offline.example/rss';
  const pending = await service.addSubscription({ url: offline });
  assert.equal(pending.status, 'error');
  assert.match(pending.lastError, /fetch failed/);
  assert.equal(pending.entryCount, 0);
  assert.equal(store.data.subscriptions.length, 2);
} finally {
  globalThis.fetch = originalFetch;
  delete globalThis.__rssSubTestHome;
  await store.dispose();
  rmSync(home, { recursive: true, force: true });
}

console.log('Subscriptions: HTML detection, feed auto-discovery, invalid-input rejection and retryable failures passed');

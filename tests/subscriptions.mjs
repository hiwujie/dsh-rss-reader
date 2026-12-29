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
service.videoPlayer = { url: async () => undefined };

const routes = new Map();
const calls = [];
const sentHeaders = new Map();
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = String(input);
  calls.push(url);
  const headers = init?.headers ? Object.fromEntries(new Headers(init.headers).entries()) : undefined;
  sentHeaders.set(url, headers);
  const route = routes.get(url);
  if (!route) throw new TypeError('fetch failed');
  if (route.requireCookie && headers?.cookie !== route.requireCookie) {
    return {
      ok: false,
      status: 401,
      url,
      headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }),
      arrayBuffer: async () => new TextEncoder().encode('<html><title>wsj.com</title>Please enable JS</html>').buffer,
    };
  }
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

  // Auto-discovery pointing at an existing feed must dedupe even when that
  // existing feed is temporarily unreachable at the second fetch.
  const duplicatePage = 'https://blog.example/duplicate-page.html';
  routes.set(duplicatePage, { type: 'text/html', body: '<!doctype html><html><head><link rel="alternate" type="application/rss+xml" href="/feed.xml"></head></html>' });
  const originalFeedRoute = routes.get(feed);
  routes.delete(feed);
  await assert.rejects(() => service.addSubscription({ url: duplicatePage }), /该订阅已存在/);
  routes.set(feed, originalFeedRoute);
  assert.equal(store.data.subscriptions.length, 2, 'duplicate discovered feed must not be persisted');

  // -- editing a subscription URL: validate first, then migrate state ---------
  const makeFeed = (channelTitle, items) => `<?xml version="1.0"?><rss version="2.0"><channel><title>${channelTitle}</title><link>https://example.test/</link>${items.map(({ guid, title, description = '' }) => `<item><guid>${guid}</guid><title>${title}</title><link>https://example.test/${guid}</link>${description ? `<description>${description}</description>` : ''}</item>`).join('')}</channel></rss>`;
  const oldFeedUrl = 'https://old.example/feed.xml';
  const newFeedUrl = 'https://new.example/feed.xml';
  routes.set(oldFeedUrl, { body: makeFeed('Old', [
    { guid: 'keep-1', title: 'Keep One', description: '<p>old body one</p>' },
    { guid: 'drop-1', title: 'Drop One', description: '<p>old body drop</p>' },
    { guid: 'keep-2', title: 'Keep Two' },
  ]) });
  routes.set(newFeedUrl, { body: makeFeed('New', [
    { guid: 'keep-1', title: 'Keep One', description: '<p>new body one</p>' },
    { guid: 'new-3', title: 'New Three' },
  ]) });
  const editable = await service.addSubscription({ url: oldFeedUrl, name: '可编辑源', group: '测试组' });
  const editableId = editable.id;
  const editableChannel = `feed:${editableId}`;
  const editedSub = () => store.data.subscriptions.find((item) => item.id === editableId);
  const keyOf = (guid) => editedSub().entries.find((entry) => entry.id === guid)?.key;
  const keepOldKey = keyOf('keep-1');
  const dropOldKey = keyOf('drop-1');
  await service.setRead({ keys: [keepOldKey, dropOldKey], read: true });
  await service.setFavorite({ key: keepOldKey, favorite: true });
  await service.getArticle({ key: keepOldKey });
  store.putAiVersion(keepOldKey, 'translation', { available: true, source: 'local', markdown: '# 旧译文' });
  store.data.annotations.push({ key: keepOldKey, quote: 'quote' });
  store.data.companionContexts = {
    session1: { text: 'ctx', key: keepOldKey, updatedAt: 1 },
    session2: { text: 'ctx2', key: dropOldKey, updatedAt: 2 },
  };
  if (!store.bodies.bodies.get(keepOldKey)) throw new Error('test setup did not cache the old article body');

  const snapshot = () => JSON.stringify({
    url: editedSub().url,
    entries: editedSub().entries.map((entry) => entry.key),
    status: editedSub().status,
    lastError: editedSub().lastError,
    read: store.data.read[keepOldKey],
    favorite: store.data.favorites[keepOldKey],
  });
  const beforeFailure = snapshot();
  routes.set('https://old.example/page.html', { type: 'text/html', body: htmlPage });
  routes.set('https://bad.example/xml', { type: 'application/xml', body: '<not-a-feed/>' });
  for (const [badUrl, pattern] of [
    ['ftp://example.test/feed.xml', /http\(s\) URL/],
    ['https://missing.example/feed.xml', /无法获取新的订阅源/],
    ['https://old.example/page.html', /普通网页.*不是 RSS\/Atom 订阅源/],
    ['https://bad.example/xml', /无法识别为 RSS\/Atom 订阅源/],
    ['https://blog.example/feed.xml', /该订阅已存在/],
  ]) {
    await assert.rejects(() => service.updateSubscription({ id: editableId, url: badUrl }), pattern);
    assert.equal(snapshot(), beforeFailure, `failed URL update must leave the old subscription untouched: ${badUrl}`);
  }

  const updated = await service.updateSubscription({ id: editableId, url: newFeedUrl });
  assert.equal(updated.id, editableId, 'editing a URL must keep the stable subscription id');
  assert.equal(editedSub().id, editableId);
  assert.equal(editedSub().url, newFeedUrl);
  assert.equal(editedSub().name, '可编辑源', 'editing a URL must not rename the subscription');
  assert.equal(editedSub().group, '测试组');
  assert.equal(editedSub().status, 'ok');
  assert.equal(editedSub().lastError, undefined);
  assert.equal(editedSub().entries.length, 2);
  const newKeepKey = keyOf('keep-1');
  const newThreeKey = keyOf('new-3');
  assert.notEqual(newKeepKey, keepOldKey, 'matching entries get canonical keys for the new feed URL');
  assert.equal(newKeepKey, `feed:${(await import('node:crypto')).createHash('sha256').update(['https://new.example/feed.xml', 'keep-1'].join('\u0000'), 'utf8').digest('hex').slice(0, 32)}`);
  assert.ok(store.data.read[newKeepKey], 'read state follows a matched entry');
  assert.equal(store.data.read[keepOldKey], undefined);
  assert.ok(store.data.favorites[newKeepKey], 'favorite follows a matched entry');
  assert.equal(store.data.favorites[keepOldKey], undefined);
  assert.equal(store.data.ai[newKeepKey]?.translation?.markdown, '# 旧译文');
  assert.equal(store.data.ai[keepOldKey], undefined);
  assert.ok(store.data.annotations.some((item) => item.key === newKeepKey));
  assert.ok(!store.data.annotations.some((item) => item.key === keepOldKey));
  assert.ok(store.data.recent.includes(newKeepKey));
  assert.ok(!store.data.recent.includes(keepOldKey));
  assert.equal(store.data.companionContexts.session1?.key, newKeepKey);
  assert.equal(store.data.companionContexts.session2, undefined);
  assert.equal(store.data.read[dropOldKey], undefined, 'state of entries that no longer exist is dropped');
  assert.equal(store.data.read[newThreeKey], undefined, 'genuinely new entries start unread');
  assert.equal(store.data.articles[keepOldKey], undefined, 'old cached article metadata is dropped');
  assert.equal(store.bodies.bodies.get(keepOldKey), undefined, 'old cached article body is dropped');
  const channelsAfter = await service.listChannels();
  assert.ok(channelsAfter.channels.some((channel) => channel.key === editableChannel && channel.url === newFeedUrl), 'channel identity stays stable while its URL changes');
  const openedAgain = await service.getArticle({ key: newKeepKey });
  assert.equal(openedAgain.article.key, newKeepKey);
  assert.equal(openedAgain.versions.translation.markdown, '# 旧译文');
  assert.match(openedAgain.html, /new body one/);
  assert.ok(!openedAgain.html.includes('old body one'), 'the old cached body is not reused');

  const callsBeforeNoop = calls.length;
  await service.updateSubscription({ id: editableId, url: newFeedUrl });
  assert.equal(calls.length, callsBeforeNoop, 'saving the same URL must not refetch or replace entries');

  await service.updateSubscription({ id: editableId, name: '改名源', group: '新组' });
  assert.equal(editedSub().name, '改名源');
  assert.equal(editedSub().group, '新组');
  assert.ok(editedSub().entries.every((entry) => entry.channelName === '改名源'));

  const autoPage = 'https://auto.example/page';
  const autoFeed = 'https://auto.example/feed.xml';
  routes.set(autoPage, { type: 'text/html', body: '<!doctype html><html><head><link rel="alternate" type="application/rss+xml" href="/feed.xml"></head></html>' });
  routes.set(autoFeed, { body: makeFeed('Auto', [{ guid: 'auto-1', title: 'Auto Story' }]) });
  const autoUpdated = await service.updateSubscription({ id: editableId, url: autoPage });
  assert.equal(autoUpdated.url, autoFeed, 'an HTML page with a feed link resolves to the discovered feed URL');
  assert.equal(editedSub().entries.length, 1);
  assert.equal(editedSub().entries[0].title, 'Auto Story');

  // -- custom request headers for a feed protected by a browser challenge ----
  const protectedUrl = 'https://protected.example/rss';
  routes.set(protectedUrl, { requireCookie: 'datadome=test-cookie', body: makeFeed('Protected', [{ guid: 'protected-1', title: 'Protected Story' }]) });
  await assert.rejects(
    () => service.updateSubscription({ id: editableId, url: protectedUrl }),
    (error) => /HTTP 401/.test(error.message) && /高级请求头/.test(error.message),
  );
  assert.equal(editedSub().url, autoFeed, 'a 401 from a protected feed must leave the old subscription untouched');
  await assert.rejects(
    () => service.updateSubscription({ id: editableId, url: protectedUrl, requestHeaders: 'Cookie: datadome=wrong' }),
    /HTTP 401/,
  );
  assert.equal(editedSub().url, autoFeed);
  await assert.rejects(
    () => service.updateSubscription({ id: editableId, url: protectedUrl, requestHeaders: 'Bad Header: x' }),
    /无效的请求头名称/,
  );
  const protectedUpdated = await service.updateSubscription({ id: editableId, url: protectedUrl, requestHeaders: 'Cookie: datadome=test-cookie' });
  assert.equal(protectedUpdated.url, protectedUrl);
  assert.equal(editedSub().requestHeaders, 'Cookie: datadome=test-cookie');
  assert.equal(editedSub().entries[0].title, 'Protected Story');
  assert.equal(sentHeaders.get(protectedUrl)?.cookie, 'datadome=test-cookie');
  assert.match(sentHeaders.get(protectedUrl)?.['user-agent'] ?? '', /Chrome\/143/);
  assert.equal(sentHeaders.get(protectedUrl)?.['sec-fetch-site'], 'none');
  assert.equal((await service.listSubscriptions()).subscriptions.find((item) => item.id === editableId)?.requestHeaders, 'Cookie: datadome=test-cookie');

  // A refresh reuses the stored headers, and saving the same URL with a new
  // Cookie validates and applies the new header set.
  sentHeaders.delete(protectedUrl);
  await service.refresh({ channel: editableChannel });
  assert.equal(sentHeaders.get(protectedUrl)?.cookie, 'datadome=test-cookie');
  await service.updateSubscription({ id: editableId, url: protectedUrl, requestHeaders: 'Cookie: datadome=test-cookie' });
  assert.equal(editedSub().requestHeaders, 'Cookie: datadome=test-cookie');
  await service.updateSubscription({ id: editableId, url: protectedUrl, requestHeaders: '' });
  assert.equal(editedSub().requestHeaders, undefined, 'clearing custom headers is saved without a fetch');
} finally {
  globalThis.fetch = originalFetch;
  delete globalThis.__rssSubTestHome;
  await store.dispose();
  rmSync(home, { recursive: true, force: true });
}

console.log('Subscriptions: HTML detection, feed auto-discovery, invalid-input rejection and retryable failures passed');
